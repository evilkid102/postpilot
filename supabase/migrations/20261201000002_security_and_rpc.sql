-- RLS, column grants, storage policies and the RPCs that own every status change.

-- ─── Helpers ────────────────────────────────────────────────────────────────
create or replace function public.is_workspace_member(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m join public.workspaces w on w.id = m.workspace_id
     where m.workspace_id = ws and m.user_id = auth.uid() and w.status = 'active'
  );
$$;

create or replace function public.has_workspace_role(ws uuid, roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m join public.workspaces w on w.id = m.workspace_id
     where m.workspace_id = ws and m.user_id = auth.uid() and m.role = any (roles) and w.status = 'active'
  );
$$;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_platform_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.shares_workspace_with(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships a join public.memberships b on a.workspace_id = b.workspace_id where a.user_id = auth.uid() and b.user_id = other);
$$;

create or replace function public.current_actor_name()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(nullif(full_name, ''), email) from public.profiles where id = auth.uid()), 'PostPilot');
$$;

-- ─── RLS ────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['plan_limits','profiles','workspaces','memberships','invitations','brands','posts','post_comments','post_events','review_links','publish_connections','publish_jobs','metric_imports','post_metrics','usage_counters','subscriptions','activity_log']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

create policy plan_limits_read on public.plan_limits for select using (true);

create policy profiles_select on public.profiles for select using (id = auth.uid() or public.shares_workspace_with(id) or public.is_platform_admin());
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name) on public.profiles to authenticated;

create policy workspaces_select on public.workspaces for select using (public.is_workspace_member(id) or public.is_platform_admin());
create policy workspaces_update on public.workspaces for update
  using (public.has_workspace_role(id, array['owner','admin']::public.member_role[]))
  with check (public.has_workspace_role(id, array['owner','admin']::public.member_role[]));
create policy workspaces_delete on public.workspaces for delete using (owner_id = auth.uid() and not is_demo);
revoke update on public.workspaces from authenticated, anon;
grant update (name, portal_name, portal_accent) on public.workspaces to authenticated;

create policy memberships_select on public.memberships for select using (public.is_workspace_member(workspace_id) or public.is_platform_admin());
create policy memberships_update on public.memberships for update
  using (public.has_workspace_role(workspace_id, array['owner']::public.member_role[]) or (public.has_workspace_role(workspace_id, array['admin']::public.member_role[]) and role <> 'owner'))
  with check (public.has_workspace_role(workspace_id, array['owner']::public.member_role[]) or (public.has_workspace_role(workspace_id, array['admin']::public.member_role[]) and role <> 'owner'));
create policy memberships_delete on public.memberships for delete
  using (user_id = auth.uid() or public.has_workspace_role(workspace_id, array['owner']::public.member_role[]) or (public.has_workspace_role(workspace_id, array['admin']::public.member_role[]) and role <> 'owner'));
revoke update on public.memberships from authenticated, anon;
grant update (role) on public.memberships to authenticated;

create policy invitations_manage on public.invitations for all
  using (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]));

-- Brands: everyone reads; owners/admins manage.
create policy brands_select on public.brands for select using (public.is_workspace_member(workspace_id));
create policy brands_insert on public.brands for insert with check (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]));
create policy brands_update on public.brands for update
  using (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]));
create policy brands_delete on public.brands for delete using (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]));
revoke update on public.brands from authenticated, anon;
grant update (name, color, voice, default_channels, require_internal_approval, is_archived) on public.brands to authenticated;

-- Posts: members create and edit content; status only moves through the RPCs below.
create policy posts_select on public.posts for select using (public.is_workspace_member(workspace_id));
create policy posts_insert on public.posts for insert with check (
  public.is_workspace_member(workspace_id) and created_by = auth.uid() and status = 'draft'
  and approved_at is null and published_at is null and published_url is null and revision = 1
);
create policy posts_update on public.posts for update using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy posts_delete on public.posts for delete using (
  public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[])
  or (created_by = auth.uid() and status <> 'published' and public.is_workspace_member(workspace_id))
);
revoke update on public.posts from authenticated, anon;
grant update (title, caption, channels, scheduled_at, media_paths) on public.posts to authenticated;

create policy comments_select on public.post_comments for select using (public.is_workspace_member(workspace_id));
create policy comments_insert on public.post_comments for insert with check (
  public.is_workspace_member(workspace_id) and author_id = auth.uid() and not is_client
);
create policy comments_delete on public.post_comments for delete using (author_id = auth.uid() and public.is_workspace_member(workspace_id));
revoke update on public.post_comments from authenticated, anon;

create policy events_select on public.post_events for select using (public.is_workspace_member(workspace_id));

create policy review_links_select on public.review_links for select using (public.is_workspace_member(workspace_id));
create policy review_links_update on public.review_links for update using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
revoke update on public.review_links from authenticated, anon;
grant update (revoked_at) on public.review_links to authenticated;

-- Connections: the encrypted secret is writable by owners/admins but never selectable.
create policy connections_select on public.publish_connections for select using (public.is_workspace_member(workspace_id));
create policy connections_insert on public.publish_connections for insert with check (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]) and created_by = auth.uid());
create policy connections_update on public.publish_connections for update
  using (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]));
create policy connections_delete on public.publish_connections for delete using (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]));
revoke select, update on public.publish_connections from authenticated, anon;
grant select (id, workspace_id, brand_id, provider, url, is_active, last_success_at, last_error, created_by, created_at, updated_at) on public.publish_connections to authenticated;
grant update (url, secret_ciphertext, is_active) on public.publish_connections to authenticated;

create policy jobs_select on public.publish_jobs for select using (public.is_workspace_member(workspace_id));

create policy metric_imports_select on public.metric_imports for select using (public.is_workspace_member(workspace_id));
create policy metric_imports_delete on public.metric_imports for delete using (public.has_workspace_role(workspace_id, array['owner','admin']::public.member_role[]));
create policy metrics_select on public.post_metrics for select using (public.is_workspace_member(workspace_id));

create policy usage_select on public.usage_counters for select using (public.is_workspace_member(workspace_id));
create policy subscriptions_select on public.subscriptions for select using (public.is_workspace_member(workspace_id));
create policy activity_select on public.activity_log for select using (public.is_workspace_member(workspace_id) or public.is_platform_admin());
create policy activity_insert on public.activity_log for insert with check (public.is_workspace_member(workspace_id) and actor_id = auth.uid());

-- ─── Storage: private post media under {workspace_id}/{brand_id}/… ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', false, 8388608, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy media_select on storage.objects for select to authenticated
  using (bucket_id = 'post-media' and public.is_workspace_member(((storage.foldername(name))[1])::uuid));
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and public.is_workspace_member(((storage.foldername(name))[1])::uuid));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and public.is_workspace_member(((storage.foldername(name))[1])::uuid));

-- ─── Workspace & invitations ────────────────────────────────────────────────
create or replace function public.create_workspace(p_name text, p_slug text)
returns public.workspaces language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); ws public.workspaces;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  insert into public.workspaces (name, slug, owner_id) values (trim(p_name), lower(p_slug), uid) returning * into ws;
  insert into public.memberships (workspace_id, user_id, role) values (ws.id, uid, 'owner');
  insert into public.activity_log (workspace_id, actor_id, action) values (ws.id, uid, 'workspace.created');
  return ws;
end;
$$;

create or replace function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); user_email text; inv public.invitations;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select email into user_email from auth.users where id = uid;
  select * into inv from public.invitations where token = p_token and accepted_at is null and expires_at > now() for update;
  if inv.id is null then raise exception 'invitation is invalid or has expired' using errcode = 'P0002'; end if;
  if inv.email <> lower(user_email) then raise exception 'this invitation was sent to a different email address' using errcode = '42501'; end if;
  insert into public.memberships (workspace_id, user_id, role) values (inv.workspace_id, uid, inv.role) on conflict do nothing;
  update public.invitations set accepted_at = now() where id = inv.id;
  insert into public.activity_log (workspace_id, actor_id, action, metadata) values (inv.workspace_id, uid, 'member.joined', jsonb_build_object('role', inv.role));
  return inv.workspace_id;
end;
$$;

create or replace function public.get_invitation(p_token text)
returns table (workspace_name text, email text, role public.member_role, expired boolean)
language sql stable security definer set search_path = '' as $$
  select w.name, i.email, i.role, (i.expires_at <= now() or i.accepted_at is not null)
    from public.invitations i join public.workspaces w on w.id = i.workspace_id where i.token = p_token;
$$;

-- ─── Approval workflow (team side) ──────────────────────────────────────────
-- Internal helper: lock a post the caller can access.
create or replace function public.lock_member_post(p_post uuid)
returns public.posts language plpgsql security definer set search_path = '' as $$
declare p public.posts;
begin
  select * into p from public.posts where id = p_post for update;
  if p.id is null or not public.is_workspace_member(p.workspace_id) then
    raise exception 'post not found' using errcode = 'P0002';
  end if;
  return p;
end;
$$;
revoke execute on function public.lock_member_post(uuid) from public, anon, authenticated;

create or replace function public.log_post_event(p public.posts, p_to public.post_status, p_actor text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_id, actor_name, note)
  values (p.workspace_id, p.id, p.status, p_to, auth.uid(), p_actor, left(coalesce(p_note, ''), 2000));
end;
$$;
revoke execute on function public.log_post_event(public.posts, public.post_status, text, text) from public, anon, authenticated;

create or replace function public.submit_post(p_post uuid)
returns public.post_status language plpgsql security definer set search_path = '' as $$
declare p public.posts; needs_internal boolean; target public.post_status;
begin
  p := public.lock_member_post(p_post);
  if p.status not in ('draft', 'changes_requested') then
    raise exception 'only drafts or posts with requested changes can be submitted' using errcode = 'P0001';
  end if;
  if cardinality(p.channels) = 0 then raise exception 'choose at least one channel before submitting' using errcode = 'P0001'; end if;
  if char_length(trim(p.caption)) = 0 then raise exception 'write a caption before submitting' using errcode = 'P0001'; end if;
  select require_internal_approval into needs_internal from public.brands where id = p.brand_id;
  target := case when needs_internal then 'internal_review' else 'client_review' end;
  perform public.log_post_event(p, target, public.current_actor_name(), '');
  update public.posts set status = target, publish_error = null where id = p.id;
  insert into public.activity_log (workspace_id, brand_id, actor_id, action, metadata)
  values (p.workspace_id, p.brand_id, auth.uid(), 'post.submitted', jsonb_build_object('title', p.title, 'to', target));
  return target;
end;
$$;

create or replace function public.review_post_internal(p_post uuid, p_approve boolean, p_note text default '')
returns public.post_status language plpgsql security definer set search_path = '' as $$
declare p public.posts; target public.post_status;
begin
  p := public.lock_member_post(p_post);
  if not public.has_workspace_role(p.workspace_id, array['owner','admin']::public.member_role[]) then
    raise exception 'only owners and admins can sign off internal reviews' using errcode = '42501';
  end if;
  if p.status <> 'internal_review' then raise exception 'this post is not awaiting internal review' using errcode = 'P0001'; end if;
  if not p_approve and char_length(trim(coalesce(p_note, ''))) = 0 then
    raise exception 'say what needs to change' using errcode = '22023';
  end if;
  target := case when p_approve then 'client_review' else 'changes_requested' end;
  perform public.log_post_event(p, target, public.current_actor_name(), p_note);
  update public.posts set status = target where id = p.id;
  if char_length(trim(coalesce(p_note, ''))) > 0 then
    insert into public.post_comments (workspace_id, post_id, author_id, author_name, is_internal, body)
    values (p.workspace_id, p.id, auth.uid(), public.current_actor_name(), true, left(trim(p_note), 2000));
  end if;
  return target;
end;
$$;

create or replace function public.withdraw_post(p_post uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.posts;
begin
  p := public.lock_member_post(p_post);
  if p.status not in ('internal_review', 'client_review', 'changes_requested', 'approved') then
    raise exception 'this post cannot be moved back to draft' using errcode = 'P0001';
  end if;
  perform public.log_post_event(p, 'draft', public.current_actor_name(), 'Moved back to draft');
  update public.posts set status = 'draft', approved_at = null, approved_by = null where id = p.id;
end;
$$;

create or replace function public.mark_post_published(p_post uuid, p_url text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.posts;
begin
  p := public.lock_member_post(p_post);
  if p.status <> 'approved' then raise exception 'only approved posts can be marked as published' using errcode = 'P0001'; end if;
  if p_url is not null and (char_length(p_url) > 500 or p_url !~* '^https?://') then
    raise exception 'enter a valid post link (https://…)' using errcode = '22023';
  end if;
  perform public.log_post_event(p, 'published', public.current_actor_name(), 'Marked as published manually');
  update public.posts set status = 'published', published_at = now(), published_url = nullif(trim(p_url), ''), publish_error = null where id = p.id;
  insert into public.activity_log (workspace_id, brand_id, actor_id, action, metadata)
  values (p.workspace_id, p.brand_id, auth.uid(), 'post.published', jsonb_build_object('title', p.title, 'manual', true));
end;
$$;

-- ─── Review links ───────────────────────────────────────────────────────────
-- Returns the raw token once; only its SHA-256 hash is stored.
create or replace function public.create_review_link(p_brand uuid, p_label text, p_days integer default 30)
returns text language plpgsql security definer set search_path = '' as $$
declare b public.brands; v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  select * into b from public.brands where id = p_brand;
  if b.id is null or not public.is_workspace_member(b.workspace_id) then raise exception 'brand not found' using errcode = 'P0002'; end if;
  if p_days not between 1 and 365 then raise exception 'links can last 1–365 days' using errcode = '22023'; end if;
  insert into public.review_links (workspace_id, brand_id, token_hash, label, created_by, expires_at)
  values (b.workspace_id, b.id, encode(extensions.digest(v_token, 'sha256'), 'hex'), left(trim(p_label), 80), auth.uid(), now() + make_interval(days => p_days));
  insert into public.activity_log (workspace_id, brand_id, actor_id, action, metadata)
  values (b.workspace_id, b.id, auth.uid(), 'review_link.created', jsonb_build_object('label', left(trim(p_label), 80)));
  return v_token;
end;
$$;

-- ─── Client portal (anonymous, token-scoped) ────────────────────────────────
create or replace function public.resolve_review_link(p_token text)
returns public.review_links language plpgsql security definer set search_path = '' as $$
declare l public.review_links;
begin
  if p_token is null or char_length(p_token) not between 16 and 128 then return null; end if;
  select rl.* into l from public.review_links rl join public.workspaces w on w.id = rl.workspace_id
   where rl.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and rl.revoked_at is null and rl.expires_at > now() and w.status = 'active';
  return l;
end;
$$;
revoke execute on function public.resolve_review_link(text) from public, anon, authenticated;

create or replace function public.portal_get(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l public.review_links;
begin
  l := public.resolve_review_link(p_token);
  if l.id is null then return null; end if;
  update public.review_links set last_used_at = now() where id = l.id;
  return (
    select jsonb_build_object(
      'link', jsonb_build_object('label', l.label, 'expires_at', l.expires_at),
      'brand', jsonb_build_object('id', b.id, 'name', b.name, 'color', b.color),
      'agency', jsonb_build_object(
        'name', coalesce(case when pl.has_custom_branding then w.portal_name end, w.name),
        'accent', case when pl.has_custom_branding then w.portal_accent end,
        'is_demo', w.is_demo),
      'posts', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', p.id, 'title', p.title, 'caption', p.caption, 'channels', p.channels,
          'scheduled_at', p.scheduled_at, 'status', p.status, 'revision', p.revision,
          'media_paths', p.media_paths, 'approved_by', p.approved_by, 'approved_at', p.approved_at,
          'comments', coalesce((
            select jsonb_agg(jsonb_build_object('author_name', c.author_name, 'is_client', c.is_client, 'body', c.body, 'created_at', c.created_at) order by c.created_at)
              from public.post_comments c where c.post_id = p.id and not c.is_internal), '[]'::jsonb)
        ) order by p.scheduled_at nulls last, p.created_at)
          from public.posts p
         where p.brand_id = b.id
           and (p.status = 'client_review'
                or (p.status in ('changes_requested', 'approved', 'published') and p.updated_at > now() - interval '30 days'))
      ), '[]'::jsonb)
    )
    from public.brands b join public.workspaces w on w.id = b.workspace_id join public.plan_limits pl on pl.plan = w.plan
    where b.id = l.brand_id
  );
end;
$$;

create or replace function public.portal_lock_post(l public.review_links, p_post uuid)
returns public.posts language plpgsql security definer set search_path = '' as $$
declare p public.posts;
begin
  if l.id is null then raise exception 'this review link is invalid or has expired' using errcode = '42501'; end if;
  select * into p from public.posts where id = p_post and brand_id = l.brand_id for update;
  if p.id is null then raise exception 'post not found' using errcode = 'P0002'; end if;
  return p;
end;
$$;
revoke execute on function public.portal_lock_post(public.review_links, uuid) from public, anon, authenticated;

create or replace function public.portal_decide(
  p_token text, p_post uuid, p_revision integer, p_approve boolean, p_name text, p_comment text default ''
) returns public.post_status language plpgsql security definer set search_path = '' as $$
declare l public.review_links; p public.posts; v_name text := left(trim(coalesce(p_name, '')), 120);
  v_comment text := left(trim(coalesce(p_comment, '')), 2000); target public.post_status;
begin
  l := public.resolve_review_link(p_token);
  p := public.portal_lock_post(l, p_post);
  if p.status <> 'client_review' then raise exception 'this post is no longer awaiting your review' using errcode = 'P0001'; end if;
  if p.revision <> p_revision then
    raise exception 'this post was updated after you opened it. Reload to see the latest version' using errcode = 'P0001';
  end if;
  if char_length(v_name) = 0 then raise exception 'enter your name' using errcode = '22023'; end if;
  if not p_approve and char_length(v_comment) = 0 then raise exception 'tell the team what to change' using errcode = '22023'; end if;

  target := case when p_approve then 'approved' else 'changes_requested' end;
  insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_name, note)
  values (p.workspace_id, p.id, p.status, target, v_name || ' (client)', v_comment);
  update public.posts
     set status = target,
         approved_at = case when p_approve then now() end,
         approved_by = case when p_approve then v_name end
   where id = p.id;
  if char_length(v_comment) > 0 then
    insert into public.post_comments (workspace_id, post_id, author_name, is_client, body)
    values (p.workspace_id, p.id, v_name, true, v_comment);
  end if;
  insert into public.activity_log (workspace_id, brand_id, action, metadata)
  values (p.workspace_id, p.brand_id, case when p_approve then 'post.client_approved' else 'post.changes_requested' end,
          jsonb_build_object('title', p.title, 'reviewer', v_name, 'post_id', p.id));
  return target;
end;
$$;

create or replace function public.portal_comment(p_token text, p_post uuid, p_name text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.review_links; p public.posts; v_name text := left(trim(coalesce(p_name, '')), 120);
  v_body text := left(trim(coalesce(p_body, '')), 2000);
begin
  l := public.resolve_review_link(p_token);
  p := public.portal_lock_post(l, p_post);
  if p.status not in ('client_review', 'changes_requested', 'approved') then
    raise exception 'comments are closed on this post' using errcode = 'P0001';
  end if;
  if char_length(v_name) = 0 or char_length(v_body) = 0 then raise exception 'enter your name and a comment' using errcode = '22023'; end if;
  insert into public.post_comments (workspace_id, post_id, author_name, is_client, body) values (p.workspace_id, p.id, v_name, true, v_body);
  insert into public.activity_log (workspace_id, brand_id, action, metadata)
  values (p.workspace_id, p.brand_id, 'post.client_commented', jsonb_build_object('title', p.title, 'reviewer', v_name, 'post_id', p.id));
end;
$$;

-- ─── Publishing queue ───────────────────────────────────────────────────────
create or replace function public.enqueue_publish_now(p_post uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.posts; c public.publish_connections; j public.publish_jobs;
begin
  p := public.lock_member_post(p_post);
  if p.status <> 'approved' then raise exception 'only approved posts can be published' using errcode = 'P0001'; end if;
  select * into c from public.publish_connections where brand_id = p.brand_id and is_active;
  if c.id is null then raise exception 'connect a publishing destination for this brand first' using errcode = 'P0001'; end if;
  select * into j from public.publish_jobs where post_id = p.id and connection_id = c.id and revision = p.revision for update;
  if j.id is not null and j.status in ('succeeded', 'running') then
    raise exception 'this version has already been sent' using errcode = 'P0001';
  end if;
  insert into public.publish_jobs (workspace_id, post_id, connection_id, revision)
  values (p.workspace_id, p.id, c.id, p.revision)
  on conflict (post_id, connection_id, revision) do update
    set status = 'queued', next_attempt_at = now(),
        max_attempts = greatest(public.publish_jobs.max_attempts, public.publish_jobs.attempts + 1)
  returning id into j.id;
  insert into public.activity_log (workspace_id, brand_id, actor_id, action, metadata)
  values (p.workspace_id, p.brand_id, auth.uid(), 'publish.queued', jsonb_build_object('title', p.title));
  return j.id;
end;
$$;

create or replace function public.retry_publish_job(p_job uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.publish_jobs; p public.posts;
begin
  select * into j from public.publish_jobs where id = p_job for update;
  if j.id is null or not public.is_workspace_member(j.workspace_id) then raise exception 'job not found' using errcode = 'P0002'; end if;
  if j.status <> 'dead' then raise exception 'only failed deliveries can be retried' using errcode = 'P0001'; end if;
  select * into p from public.posts where id = j.post_id;
  if p.status <> 'approved' or p.revision <> j.revision then
    raise exception 'the post changed since this delivery; publish the current version instead' using errcode = 'P0001';
  end if;
  -- One more attempt, recorded in the job's attempt count and the audit log.
  update public.publish_jobs set status = 'queued', next_attempt_at = now(), max_attempts = attempts + 1, finished_at = null where id = j.id;
  insert into public.activity_log (workspace_id, brand_id, actor_id, action, metadata)
  values (j.workspace_id, p.brand_id, auth.uid(), 'publish.retried', jsonb_build_object('title', p.title, 'attempts', j.attempts));
end;
$$;

-- Worker side (service role only).
create or replace function public.enqueue_due_publish_jobs()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.publish_jobs (workspace_id, post_id, connection_id, revision)
  select p.workspace_id, p.id, c.id, p.revision
    from public.posts p
    join public.publish_connections c on c.brand_id = p.brand_id and c.is_active
    join public.workspaces w on w.id = p.workspace_id and w.status = 'active'
   where p.status = 'approved' and p.scheduled_at <= now() and p.scheduled_at > now() - interval '7 days'
  on conflict (post_id, connection_id, revision) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.claim_publish_jobs(p_limit integer default 10)
returns setof public.publish_jobs language plpgsql security definer set search_path = '' as $$
begin
  -- Jobs stuck in "running" (worker crashed / timed out) past their attempt budget are dead.
  update public.publish_jobs set status = 'dead', finished_at = now(), last_error = coalesce(last_error, 'Worker timed out')
   where status = 'running' and locked_at < now() - interval '5 minutes' and attempts >= max_attempts;
  return query
  update public.publish_jobs j set status = 'running', locked_at = now(), attempts = j.attempts + 1
   where j.id in (
     select id from public.publish_jobs
      where (status in ('queued', 'failed') and next_attempt_at <= now())
         or (status = 'running' and locked_at < now() - interval '5 minutes')
      order by next_attempt_at
      limit least(greatest(p_limit, 1), 50)
      for update skip locked)
  returning j.*;
end;
$$;

create or replace function public.complete_publish_job(
  p_job uuid, p_ok boolean, p_status integer default null, p_error text default null, p_final boolean default false
) returns public.publish_job_status language plpgsql security definer set search_path = '' as $$
declare j public.publish_jobs; p public.posts; v_error text := left(p_error, 1000); outcome public.publish_job_status;
begin
  select * into j from public.publish_jobs where id = p_job for update;
  if j.id is null or j.status <> 'running' then return j.status; end if;
  select * into p from public.posts where id = j.post_id for update;

  if p_ok then
    outcome := 'succeeded';
    update public.publish_jobs set status = outcome, finished_at = now(), response_status = p_status, last_error = null where id = j.id;
    update public.publish_connections set last_success_at = now(), last_error = null where id = j.connection_id;
    if p.status = 'approved' and p.revision = j.revision then
      insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_name, note)
      values (p.workspace_id, p.id, p.status, 'published', 'PostPilot publisher', 'Delivered to webhook');
      update public.posts set status = 'published', published_at = now(), publish_error = null where id = p.id;
    end if;
    insert into public.activity_log (workspace_id, brand_id, action, metadata)
    values (j.workspace_id, p.brand_id, 'post.published', jsonb_build_object('title', p.title, 'manual', false));
  elsif p_final or j.attempts >= j.max_attempts then
    outcome := 'dead';
    update public.publish_jobs set status = outcome, finished_at = now(), response_status = p_status, last_error = v_error where id = j.id;
    update public.publish_connections set last_error = v_error where id = j.connection_id;
    update public.posts set publish_error = v_error where id = p.id and status = 'approved';
    insert into public.activity_log (workspace_id, brand_id, action, metadata)
    values (j.workspace_id, p.brand_id, 'publish.failed', jsonb_build_object('title', p.title, 'error', v_error, 'attempts', j.attempts));
  else
    outcome := 'failed';
    -- Exponential backoff: 1, 5, 25 … minutes.
    update public.publish_jobs
       set status = outcome, response_status = p_status, last_error = v_error,
           next_attempt_at = now() + make_interval(mins => power(5, j.attempts - 1)::integer)
     where id = j.id;
  end if;
  return outcome;
end;
$$;

-- ─── Analytics import (atomic replace per brand/channel/date/url) ──────────
create or replace function public.import_metrics(p_brand uuid, p_file_name text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare b public.brands; v_import uuid; n integer;
begin
  select * into b from public.brands where id = p_brand;
  if b.id is null or not public.is_workspace_member(b.workspace_id) then raise exception 'brand not found' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 5000 then
    raise exception 'import between 1 and 5,000 rows' using errcode = '22023';
  end if;

  create temporary table incoming on commit drop as
  select (r ->> 'date')::date as date, (r ->> 'channel')::public.post_channel as channel, nullif(r ->> 'url', '') as url,
         greatest(coalesce((r ->> 'impressions')::integer, 0), 0) as impressions,
         greatest(coalesce((r ->> 'engagements')::integer, 0), 0) as engagements,
         greatest(coalesce((r ->> 'clicks')::integer, 0), 0) as clicks
    from jsonb_array_elements(p_rows) r;

  insert into public.metric_imports (workspace_id, brand_id, file_name, row_count, created_by)
  values (b.workspace_id, b.id, left(coalesce(p_file_name, 'import.csv'), 200), jsonb_array_length(p_rows), auth.uid())
  returning id into v_import;

  delete from public.post_metrics m using incoming i
   where m.brand_id = b.id and m.channel = i.channel and m.date = i.date and coalesce(m.url, '') = coalesce(i.url, '');

  insert into public.post_metrics (workspace_id, brand_id, post_id, import_id, channel, date, url, impressions, engagements, clicks)
  select b.workspace_id, b.id,
         (select p.id from public.posts p where p.brand_id = b.id and i.url is not null and p.published_url = i.url limit 1),
         v_import, i.channel, i.date, i.url, i.impressions, i.engagements, i.clicks
    from incoming i;
  get diagnostics n = row_count;

  insert into public.activity_log (workspace_id, brand_id, actor_id, action, metadata)
  values (b.workspace_id, b.id, auth.uid(), 'metrics.imported', jsonb_build_object('rows', n, 'file', left(coalesce(p_file_name, ''), 200)));
  return n;
end;
$$;

create or replace function public.consume_ai_generation(ws uuid)
returns table (allowed boolean, used integer, cap integer)
language plpgsql security definer set search_path = '' as $$
declare month_start date := date_trunc('month', now() at time zone 'utc')::date; v_cap integer; v_used integer;
begin
  if not public.is_workspace_member(ws) then raise exception 'not a member of this workspace' using errcode = '42501'; end if;
  select pl.ai_generations_per_month into v_cap from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = ws;
  insert into public.usage_counters (workspace_id, period) values (ws, month_start) on conflict do nothing;
  select u.ai_generations into v_used from public.usage_counters u where u.workspace_id = ws and u.period = month_start for update;
  if v_cap is not null and v_used >= v_cap then return query select false, v_used, v_cap; return; end if;
  update public.usage_counters set ai_generations = ai_generations + 1 where workspace_id = ws and period = month_start;
  return query select true, v_used + 1, v_cap;
end;
$$;

-- ─── Grants ─────────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  foreach f in array array[
    'create_workspace(text, text)', 'accept_invitation(text)', 'submit_post(uuid)', 'review_post_internal(uuid, boolean, text)',
    'withdraw_post(uuid)', 'mark_post_published(uuid, text)', 'create_review_link(uuid, text, integer)',
    'enqueue_publish_now(uuid)', 'retry_publish_job(uuid)', 'import_metrics(uuid, text, jsonb)', 'consume_ai_generation(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array[
    'enqueue_due_publish_jobs()', 'claim_publish_jobs(integer)', 'complete_publish_job(uuid, boolean, integer, text, boolean)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end;
$$;
grant execute on function public.get_invitation(text) to anon, authenticated;
grant execute on function public.portal_get(text) to anon, authenticated;
grant execute on function public.portal_decide(text, uuid, integer, boolean, text, text) to anon, authenticated;
grant execute on function public.portal_comment(text, uuid, text, text) to anon, authenticated;
