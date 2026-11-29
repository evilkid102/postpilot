-- PostPilot core schema. Workspaces are agencies (or in-house teams); brands are the clients whose
-- content they plan. Every tenant table carries workspace_id; post children use composite FKs so a
-- row can never point at another agency's brand or post.

create extension if not exists pgcrypto with schema extensions;

create type public.plan_tier as enum ('free', 'pro', 'business');
create type public.member_role as enum ('owner', 'admin', 'member');
create type public.workspace_status as enum ('active', 'suspended');
create type public.post_status as enum ('draft', 'internal_review', 'client_review', 'changes_requested', 'approved', 'published');
create type public.post_channel as enum ('instagram', 'facebook', 'linkedin', 'tiktok', 'x');
create type public.publish_job_status as enum ('queued', 'running', 'succeeded', 'failed', 'dead');

-- ─── Plans ──────────────────────────────────────────────────────────────────
create table public.plan_limits (
  plan public.plan_tier primary key,
  price_monthly_cents integer not null,
  seats integer,
  brands integer,
  scheduled_posts_per_month integer,
  ai_generations_per_month integer,
  has_custom_branding boolean not null default false,
  has_internal_approval boolean not null default false
);
insert into public.plan_limits values
  ('free',     0,    1,  1,  30,   20,   false, false),
  ('pro',      2500, 3,  5,  500,  500,  true,  false),
  ('business', 8900, 10, 25, null, 3000, true,  true);

-- ─── Identity & tenancy ─────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  owner_id uuid not null references auth.users (id) on delete restrict,
  plan public.plan_tier not null default 'free' references public.plan_limits (plan),
  status public.workspace_status not null default 'active',
  is_demo boolean not null default false,
  -- Client portal branding (Pro+). Applied by portal_get only when the plan allows it.
  portal_name text check (portal_name is null or char_length(portal_name) between 2 and 80),
  portal_accent text check (portal_accent is null or portal_accent ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workspaces_owner_idx on public.workspaces (owner_id);

create table public.memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  constraint memberships_user_id_profiles_fkey foreign key (user_id) references public.profiles (id) on delete cascade
);
create index memberships_user_idx on public.memberships (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and email = lower(email)),
  role public.member_role not null default 'member' check (role <> 'owner'),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invitations_pending_idx on public.invitations (workspace_id, email) where accepted_at is null;

-- ─── Brands (the clients an agency plans content for) ──────────────────────
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  color text not null default '#3156F5' check (color ~ '^#[0-9a-fA-F]{6}$'),
  voice text not null default '' check (char_length(voice) <= 1000),
  default_channels public.post_channel[] not null default '{instagram,linkedin}',
  require_internal_approval boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);
create index brands_ws_idx on public.brands (workspace_id);

-- ─── Posts ──────────────────────────────────────────────────────────────────
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  brand_id uuid not null,
  title text not null check (char_length(title) between 1 and 140),
  caption text not null default '' check (char_length(caption) <= 5000),
  channels public.post_channel[] not null default '{}' check (cardinality(channels) <= 5),
  scheduled_at timestamptz,
  status public.post_status not null default 'draft',
  media_paths text[] not null default '{}' check (cardinality(media_paths) <= 10),
  -- Bumped on every content change; a client decision must name the revision it saw.
  revision integer not null default 1,
  ai_generated boolean not null default false,
  approved_at timestamptz,
  approved_by text check (char_length(approved_by) <= 120),
  published_at timestamptz,
  published_url text check (published_url is null or (char_length(published_url) <= 500 and published_url ~* '^https?://')),
  publish_error text check (char_length(publish_error) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, brand_id) references public.brands (workspace_id, id) on delete cascade
);
create index posts_ws_schedule_idx on public.posts (workspace_id, scheduled_at);
create index posts_brand_status_idx on public.posts (brand_id, status);
create index posts_published_url_idx on public.posts (brand_id, published_url) where published_url is not null;

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  post_id uuid not null,
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null check (char_length(author_name) between 1 and 120),
  is_client boolean not null default false,
  -- Internal notes are never shown in the client portal.
  is_internal boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (workspace_id, post_id) references public.posts (workspace_id, id) on delete cascade,
  check (not (is_client and is_internal))
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);

create table public.post_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  post_id uuid not null,
  from_status public.post_status,
  to_status public.post_status not null,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null default '',
  note text not null default '' check (char_length(note) <= 2000),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (workspace_id, post_id) references public.posts (workspace_id, id) on delete cascade
);
create index post_events_post_idx on public.post_events (post_id, created_at);

-- ─── Client review links (token stored as a SHA-256 hash only) ─────────────
create table public.review_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  brand_id uuid not null,
  token_hash text not null unique,
  label text not null check (char_length(label) between 1 and 80),
  created_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, brand_id) references public.brands (workspace_id, id) on delete cascade
);
create index review_links_brand_idx on public.review_links (brand_id);

-- ─── Publishing: connections + job queue ────────────────────────────────────
-- v1 ships one working destination: a signed webhook (Zapier, Make, n8n, custom). Native network
-- adapters need platform app review and are listed in the UI as "Requires platform approval".
create table public.publish_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  brand_id uuid not null,
  provider text not null default 'webhook' check (provider in ('webhook')),
  url text not null check (char_length(url) <= 500 and url ~* '^https?://'),
  -- AES-256-GCM ciphertext of the signing secret (see src/lib/crypto.ts). Never selectable by clients.
  secret_ciphertext text not null,
  is_active boolean not null default true,
  last_success_at timestamptz,
  last_error text check (char_length(last_error) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, provider),
  foreign key (workspace_id, brand_id) references public.brands (workspace_id, id) on delete cascade
);

create table public.publish_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  post_id uuid not null,
  connection_id uuid not null references public.publish_connections (id) on delete cascade,
  revision integer not null,
  status public.publish_job_status not null default 'queued',
  attempts integer not null default 0,
  max_attempts integer not null default 3 check (max_attempts between 1 and 20),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text check (char_length(last_error) <= 1000),
  response_status integer,
  created_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  -- One delivery per post revision per destination: the idempotency key sent to receivers is the job id.
  unique (post_id, connection_id, revision),
  foreign key (workspace_id, post_id) references public.posts (workspace_id, id) on delete cascade
);
create index publish_jobs_due_idx on public.publish_jobs (next_attempt_at) where status in ('queued', 'failed');
create index publish_jobs_ws_idx on public.publish_jobs (workspace_id, created_at desc);

-- ─── Imported analytics ─────────────────────────────────────────────────────
create table public.metric_imports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  brand_id uuid not null,
  file_name text not null check (char_length(file_name) <= 200),
  row_count integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, brand_id) references public.brands (workspace_id, id) on delete cascade
);

create table public.post_metrics (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  brand_id uuid not null,
  post_id uuid references public.posts (id) on delete set null,
  import_id uuid references public.metric_imports (id) on delete cascade,
  channel public.post_channel not null,
  date date not null,
  url text check (char_length(url) <= 500),
  impressions integer not null default 0 check (impressions >= 0),
  engagements integer not null default 0 check (engagements >= 0),
  clicks integer not null default 0 check (clicks >= 0),
  created_at timestamptz not null default now(),
  foreign key (workspace_id, brand_id) references public.brands (workspace_id, id) on delete cascade
);
create index post_metrics_brand_date_idx on public.post_metrics (brand_id, date);
create index post_metrics_ws_date_idx on public.post_metrics (workspace_id, date);

-- ─── Usage, billing, audit ──────────────────────────────────────────────────
create table public.usage_counters (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  period date not null,
  ai_generations integer not null default 0,
  primary key (workspace_id, period)
);

create table public.subscriptions (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'inactive',
  price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.activity_log (
  id bigint generated always as identity primary key,
  workspace_id uuid references public.workspaces (id) on delete cascade,
  brand_id uuid,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) <= 80),
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_ws_idx on public.activity_log (workspace_id, created_at desc);

-- ─── Triggers ───────────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch_workspaces before update on public.workspaces for each row execute function public.touch_updated_at();
create trigger touch_brands before update on public.brands for each row execute function public.touch_updated_at();
create trigger touch_posts before update on public.posts for each row execute function public.touch_updated_at();
create trigger touch_connections before update on public.publish_connections for each row execute function public.touch_updated_at();

create or replace function public.enforce_seat_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cap integer; used integer;
begin
  select pl.seats into cap from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = new.workspace_id for update of w;
  if cap is null then return new; end if;
  select count(*) into used from public.memberships where workspace_id = new.workspace_id;
  if used >= cap then raise exception 'seat limit reached for this plan' using errcode = 'P0001', hint = 'upgrade_required'; end if;
  return new;
end;
$$;
create trigger memberships_seat_limit before insert on public.memberships for each row execute function public.enforce_seat_limit();

create or replace function public.protect_owner_membership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.workspaces where id = old.workspace_id and owner_id = old.user_id) then
    if tg_op = 'DELETE' or new.role <> 'owner' then
      raise exception 'the workspace owner cannot be removed or demoted' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;
create trigger memberships_protect_owner before update or delete on public.memberships for each row execute function public.protect_owner_membership();

-- Brand cap per plan, and internal approval only on plans that include it.
create or replace function public.enforce_brand_rules()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cap integer; used integer; allows_internal boolean;
begin
  select pl.brands, pl.has_internal_approval into cap, allows_internal
    from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = new.workspace_id for update of w;
  if new.require_internal_approval and not allows_internal
     and (tg_op = 'INSERT' or not old.require_internal_approval) then
    raise exception 'internal approval steps are available on the Business plan' using errcode = 'P0001', hint = 'upgrade_required';
  end if;
  if cap is not null and not new.is_archived and (tg_op = 'INSERT' or old.is_archived) then
    select count(*) into used from public.brands where workspace_id = new.workspace_id and not is_archived and id <> new.id;
    if used >= cap then raise exception 'brand limit reached for this plan' using errcode = 'P0001', hint = 'upgrade_required'; end if;
  end if;
  return new;
end;
$$;
create trigger brands_rules before insert or update on public.brands for each row execute function public.enforce_brand_rules();

-- Scheduled-post cap per calendar month (UTC) of the scheduled date.
create or replace function public.enforce_schedule_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cap integer; used integer; month_start timestamptz;
begin
  if new.scheduled_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.scheduled_at is not null
     and date_trunc('month', old.scheduled_at at time zone 'utc') = date_trunc('month', new.scheduled_at at time zone 'utc') then
    return new;
  end if;
  select pl.scheduled_posts_per_month into cap from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = new.workspace_id;
  if cap is null then return new; end if;
  month_start := date_trunc('month', new.scheduled_at at time zone 'utc') at time zone 'utc';
  select count(*) into used from public.posts
   where workspace_id = new.workspace_id and id <> new.id
     and scheduled_at >= month_start and scheduled_at < month_start + interval '1 month';
  if used >= cap then raise exception 'scheduled post limit reached for this month on your plan' using errcode = 'P0001', hint = 'upgrade_required'; end if;
  return new;
end;
$$;
create trigger posts_schedule_limit before insert or update of scheduled_at on public.posts for each row execute function public.enforce_schedule_limit();

-- Content edits: published posts are frozen; editing an approved post sends it back to draft;
-- any content change bumps the revision so a stale client approval is rejected.
create or replace function public.guard_post_content()
returns trigger language plpgsql security definer set search_path = '' as $$
declare content_changed boolean;
begin
  content_changed := new.title is distinct from old.title or new.caption is distinct from old.caption
    or new.channels is distinct from old.channels or new.media_paths is distinct from old.media_paths;
  if old.status = 'published' and (content_changed or new.scheduled_at is distinct from old.scheduled_at) then
    raise exception 'published posts cannot be edited' using errcode = 'P0001';
  end if;
  if content_changed then
    new.revision := old.revision + 1;
    if old.status = 'approved' and new.status = 'approved' then
      new.status := 'draft';
      new.approved_at := null;
      new.approved_by := null;
      insert into public.post_events (workspace_id, post_id, from_status, to_status, actor_id, note)
      values (old.workspace_id, old.id, 'approved', 'draft', auth.uid(), 'Edited after approval, so it needs approving again.');
    end if;
  end if;
  return new;
end;
$$;
create trigger posts_guard_content before update on public.posts for each row execute function public.guard_post_content();
