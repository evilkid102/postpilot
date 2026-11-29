-- Reporting (SECURITY INVOKER → RLS applies) and the demo seeder (service role only).

create or replace function public.pp_overview(ws uuid, p_brand uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with p as (select * from public.posts where workspace_id = ws and (p_brand is null or brand_id = p_brand)),
       approvals as (
         select a.post_id, a.created_at - (
                  select max(r.created_at) from public.post_events r
                   where r.post_id = a.post_id and r.to_status = 'client_review' and r.created_at < a.created_at) as turnaround
           from public.post_events a
          where a.workspace_id = ws and a.to_status = 'approved' and a.created_at > now() - interval '30 days'
            and (p_brand is null or a.post_id in (select id from p))
       ),
       decisions as (
         select to_status from public.post_events e
          where e.workspace_id = ws and e.from_status = 'client_review' and e.to_status in ('approved', 'changes_requested')
            and e.created_at > now() - interval '30 days' and (p_brand is null or e.post_id in (select id from p))
       )
  select jsonb_build_object(
    'drafts', (select count(*) from p where status = 'draft'),
    'internal_review', (select count(*) from p where status = 'internal_review'),
    'client_review', (select count(*) from p where status = 'client_review'),
    'changes_requested', (select count(*) from p where status = 'changes_requested'),
    'approved_upcoming', (select count(*) from p where status = 'approved' and (scheduled_at is null or scheduled_at >= now())),
    'scheduled_next_7d', (select count(*) from p where scheduled_at >= now() and scheduled_at < now() + interval '7 days' and status <> 'published'),
    'published_30d', (select count(*) from p where status = 'published' and published_at > now() - interval '30 days'),
    'at_risk', (select count(*) from p where scheduled_at < now() + interval '48 hours' and status in ('draft', 'internal_review', 'client_review', 'changes_requested')),
    'publish_failures', (select count(*) from public.publish_jobs j where j.workspace_id = ws and j.status = 'dead' and j.post_id in (select id from p where status = 'approved')),
    'avg_approval_hours', (select round((extract(epoch from avg(turnaround)) / 3600)::numeric, 1) from approvals where turnaround is not null),
    'first_pass_approval_pct', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where to_status = 'approved') / count(*)) end from decisions)
  );
$$;

create or replace function public.pp_weekly(ws uuid, p_weeks integer default 8)
returns table (week date, scheduled bigint, approved bigint, published bigint)
language sql stable security invoker set search_path = '' as $$
  with weeks as (
    select (date_trunc('week', now()) - make_interval(weeks => g))::date as week
      from generate_series(least(greatest(p_weeks, 1), 26) - 2, -1, -1) g
  )
  select w.week,
         (select count(*) from public.posts p where p.workspace_id = ws and p.scheduled_at >= w.week and p.scheduled_at < w.week + 7),
         (select count(*) from public.post_events e where e.workspace_id = ws and e.to_status = 'approved' and e.created_at >= w.week and e.created_at < w.week + 7),
         (select count(*) from public.posts p where p.workspace_id = ws and p.published_at >= w.week and p.published_at < w.week + 7)
    from weeks w order by w.week;
$$;

create or replace function public.metrics_daily(ws uuid, p_brand uuid default null, p_days integer default 30)
returns table (date date, impressions bigint, engagements bigint, clicks bigint)
language sql stable security invoker set search_path = '' as $$
  with days as (
    select (current_date - g)::date as date from generate_series(least(greatest(p_days, 1), 365) - 1, 0, -1) g
  )
  select d.date, coalesce(sum(m.impressions), 0)::bigint, coalesce(sum(m.engagements), 0)::bigint, coalesce(sum(m.clicks), 0)::bigint
    from days d left join public.post_metrics m on m.date = d.date and m.workspace_id = ws and (p_brand is null or m.brand_id = p_brand)
   group by d.date order by d.date;
$$;

create or replace function public.metrics_by_channel(ws uuid, p_brand uuid default null, p_days integer default 30)
returns table (channel public.post_channel, impressions bigint, engagements bigint, clicks bigint)
language sql stable security invoker set search_path = '' as $$
  select m.channel, sum(m.impressions)::bigint, sum(m.engagements)::bigint, sum(m.clicks)::bigint
    from public.post_metrics m
   where m.workspace_id = ws and (p_brand is null or m.brand_id = p_brand) and m.date > current_date - least(greatest(p_days, 1), 365)
   group by m.channel order by 2 desc;
$$;

create or replace function public.top_posts(ws uuid, p_brand uuid default null, p_days integer default 30, p_limit integer default 10)
returns table (post_id uuid, title text, brand_id uuid, impressions bigint, engagements bigint, clicks bigint)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.title, p.brand_id, sum(m.impressions)::bigint, sum(m.engagements)::bigint, sum(m.clicks)::bigint
    from public.post_metrics m join public.posts p on p.id = m.post_id
   where m.workspace_id = ws and (p_brand is null or m.brand_id = p_brand) and m.date > current_date - least(greatest(p_days, 1), 365)
   group by p.id, p.title, p.brand_id
   order by 5 desc, 4 desc
   limit least(greatest(p_limit, 1), 50);
$$;

grant execute on function public.pp_overview(uuid, uuid) to authenticated;
grant execute on function public.pp_weekly(uuid, integer) to authenticated;
grant execute on function public.metrics_daily(uuid, uuid, integer) to authenticated;
grant execute on function public.metrics_by_channel(uuid, uuid, integer) to authenticated;
grant execute on function public.top_posts(uuid, uuid, integer, integer) to authenticated;

-- ─── Demo seeder ────────────────────────────────────────────────────────────
-- A fictional agency with three client brands: three weeks of published history (with imported
-- metrics) and three weeks ahead in every approval state. The Blue Fern review link uses a fixed,
-- public token so visitors can try the client portal: DEMO ONLY.
create or replace function public.seed_demo_workspace(p_owner uuid, p_members uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  ws uuid; br uuid; post uuid; member uuid; owner_name text;
  b record; i integer; d integer; v_status public.post_status; v_at timestamptz; cap text; chans public.post_channel[];
  k integer; md integer; imps integer;
  brands jsonb := '[
    {"name":"Blue Fern Café","color":"#1F8A5B","internal":false,"client":"Maya Chen",
     "voice":"Warm, local and a little playful. Short sentences. Celebrate regulars and seasonal produce. No hard selling.",
     "channels":["instagram","facebook"],
     "posts":[["Autumn menu launch","Our autumn menu lands Thursday: roast pumpkin toast, chai pancakes and a maple flat white. Come say hi 🍂"],
              ["Meet the roaster","Every bean we pour comes from Bean Brothers, ten minutes down the road. Here is Sam, the reason your morning tastes this good."],
              ["Rainy day special","Rainy outside, cosy inside. Any hot drink + banana bread for $9 until 11am today."],
              ["Local artist wall","This month our walls belong to Priya Nair. Her harbour sketches are on show (and for sale) until the 30th."],
              ["Weekend brunch hours","New weekend hours: 7am–3pm, with brunch served all day. Bookings for 6+ via the link in bio."],
              ["Staff pick: iced matcha","Staff pick of the week: Jordan’s iced matcha with oat milk and a hint of vanilla. Dangerous."]]},
    {"name":"Northgate Fitness","color":"#E2532D","internal":false,"client":"Liam O’Brien",
     "voice":"Energetic and encouraging, never shaming. Practical tips. Inclusive of beginners. Clear calls to action.",
     "channels":["instagram","tiktok","facebook"],
     "posts":[["6-week strength challenge","Our 6-week strength challenge starts Monday. All levels, coached sessions, and a progress check-in every Friday. Spots are limited."],
              ["Form tip: deadlift","Form tip: keep the bar close, brace before you pull, and push the floor away. Save this for your next session."],
              ["Member spotlight","Member spotlight: Aisha joined in March and just hit her first unassisted pull-up. Huge."],
              ["New 6am classes","Early birds, this one is for you: new 6am HIIT and mobility classes from next week."],
              ["Recovery week","Recovery matters as much as training. This week: free stretching workshops after every evening class."],
              ["Bring a friend","Bring a friend for free all week. Training is better together."]]},
    {"name":"Lumen Skincare","color":"#8B5CF6","internal":true,"client":"Sofia Duarte",
     "voice":"Calm, expert and evidence-led. Avoid medical claims. Explain ingredients simply. Elegant, minimal emoji.",
     "channels":["instagram","linkedin"],
     "posts":[["Niacinamide explained","What does niacinamide actually do? It supports your skin barrier and helps even out tone. Here is how to layer it."],
              ["Behind the formula","Behind the formula: why our Daily Veil SPF took 14 months and 38 test batches to get right."],
              ["Refill programme","Our refill programme is live. Return your empty jars in store and we will refill them at 20% off."],
              ["Hiring: product chemist","We are hiring a product chemist to join our Melbourne lab. Details on our careers page."],
              ["Winter routine","Switching to a winter routine: richer moisturiser at night, SPF every morning (yes, even when it is grey)."],
              ["Founder note","A note from our founder on three years of Lumen, and what we are building next."]]}
  ]';
begin
  perform setseed(0.42);
  delete from public.workspaces where is_demo;
  select coalesce(nullif(full_name, ''), 'Demo owner') into owner_name from public.profiles where id = p_owner;

  insert into public.workspaces (name, slug, owner_id, plan, is_demo, portal_name, portal_accent)
  values ('Brightside Social', 'demo', p_owner, 'business', true, 'Brightside Social', '#3156F5') returning id into ws;
  insert into public.memberships (workspace_id, user_id, role) values (ws, p_owner, 'owner');
  foreach member in array coalesce(p_members, '{}') loop
    insert into public.memberships (workspace_id, user_id, role) values (ws, member, 'member');
  end loop;

  k := 0;
  for b in select value from jsonb_array_elements(brands) loop
    k := k + 1;
    insert into public.brands (workspace_id, name, color, voice, default_channels, require_internal_approval)
    values (ws, b.value ->> 'name', b.value ->> 'color', b.value ->> 'voice',
            array(select jsonb_array_elements_text(b.value -> 'channels'))::public.post_channel[], (b.value ->> 'internal')::boolean)
    returning id into br;
    chans := array(select jsonb_array_elements_text(b.value -> 'channels'))::public.post_channel[];

    for i in 0..11 loop
      d := -20 + i * 4 + k;
      v_at := date_trunc('day', now()) + make_interval(days => d, hours => (array[9, 12, 17])[1 + (i % 3)]);
      cap := b.value -> 'posts' -> (i % 6) ->> 1;
      v_status := case
        when d < -1 then 'published'
        when d < 10 then (array['approved', 'client_review', 'changes_requested']::public.post_status[])[1 + (i % 3)]
        when (b.value ->> 'internal')::boolean and i % 2 = 0 then 'internal_review'
        else (array['draft', 'client_review']::public.post_status[])[1 + (i % 2)]
      end;

      insert into public.posts (workspace_id, brand_id, title, caption, channels, scheduled_at, created_by, created_at)
      values (ws, br, (b.value -> 'posts' -> (i % 6) ->> 0) || case when i >= 6 then ' (part 2)' else '' end, cap, chans, v_at, p_owner, v_at - interval '6 days')
      returning id into post;

      if v_status <> 'draft' then
        insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_id, actor_name, created_at)
        values (ws, post, 'draft', case when (b.value ->> 'internal')::boolean then 'internal_review' else 'client_review' end::public.post_status, p_owner, owner_name, least(v_at - interval '5 days', now() - make_interval(hours => 40 + i * 5)));
      end if;
      if (b.value ->> 'internal')::boolean and v_status not in ('draft', 'internal_review') then
        insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_id, actor_name, created_at)
        values (ws, post, 'internal_review', 'client_review', p_owner, owner_name, least(v_at - interval '4 days 20 hours', now() - make_interval(hours => 30 + i * 5)));
      end if;
      if v_status in ('approved', 'published') then
        insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_name, created_at)
        values (ws, post, 'client_review', 'approved', (b.value ->> 'client') || ' (client)', least(v_at - make_interval(days => 3, hours => 2 + i), now() - make_interval(hours => 3 + i * 5)));
        update public.posts set approved_at = least(v_at - interval '3 days', now() - make_interval(hours => 3 + i * 5)), approved_by = b.value ->> 'client' where id = post;
      end if;
      if v_status = 'changes_requested' then
        insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_name, note, created_at)
        values (ws, post, 'client_review', 'changes_requested', (b.value ->> 'client') || ' (client)', 'Can we use the photo from last week''s shoot instead?', now() - interval '20 hours');
        insert into public.post_comments (workspace_id, post_id, author_name, is_client, body, created_at)
        values (ws, post, b.value ->> 'client', true, 'Can we use the photo from last week''s shoot instead? And mention the date in the first line.', now() - interval '20 hours');
      end if;
      if v_status = 'published' then
        insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_id, actor_name, note, created_at)
        values (ws, post, 'approved', 'published', p_owner, owner_name, 'Marked as published manually', v_at);
        update public.posts set published_at = v_at, published_url = 'https://example.com/demo/' || k || '/' || i where id = post;
        -- Fictional metrics for the demo, as if imported from each network's CSV export.
        for md in 0..6 loop
          imps := (350 + random() * 1400)::integer / (md + 1);
          insert into public.post_metrics (workspace_id, brand_id, post_id, channel, date, url, impressions, engagements, clicks)
          select ws, br, post, c, (v_at + make_interval(days => md))::date, 'https://example.com/demo/' || k || '/' || i,
                 imps, (imps * (0.03 + random() * 0.05))::integer, (imps * (0.004 + random() * 0.012))::integer
            from unnest(chans) c;
        end loop;
      end if;
      if i = 9 and v_status <> 'draft' then
        insert into public.post_comments (workspace_id, post_id, author_id, author_name, is_internal, body, created_at)
        values (ws, post, p_owner, owner_name, true, 'Waiting on final photos from the shoot before we lock this in.', now() - interval '2 days');
      end if;
      -- Status is set last so the content guard and limits see the final shape.
      update public.posts set status = v_status where id = post;
    end loop;

    if k = 1 then
      insert into public.review_links (workspace_id, brand_id, token_hash, label, created_by, expires_at)
      values (ws, br, encode(extensions.digest('demo-client-review-blue-fern-cafe', 'sha256'), 'hex'), 'Maya at Blue Fern (public demo link)', p_owner, now() + interval '1 year');
    end if;
  end loop;

  insert into public.activity_log (workspace_id, actor_id, action, metadata, created_at)
  select ws, null,
         case e.to_status when 'approved' then 'post.client_approved' else 'post.changes_requested' end,
         jsonb_build_object('title', p.title, 'reviewer', replace(e.actor_name, ' (client)', ''), 'post_id', p.id), e.created_at
    from public.post_events e join public.posts p on p.id = e.post_id
   where e.workspace_id = ws and e.from_status = 'client_review' and e.created_at > now() - interval '7 days';

  insert into public.subscriptions (workspace_id, status) values (ws, 'demo');
  return ws;
end;
$$;
revoke execute on function public.seed_demo_workspace(uuid, uuid[]) from public, anon, authenticated;
