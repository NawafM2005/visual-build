-- VisualBuild RLS policies — Stage 2
-- Run AFTER 20260429000001_schema.sql

-- ─── Helper: resolves the calling user's business_id ─────────────────────────
-- security definer runs as the function owner, so it can read business_users
-- even when RLS is enabled on that table.
create or replace function auth_business_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select business_id
  from   business_users
  where  user_id = auth.uid()
$$;

-- ─── Enable RLS ──────────────────────────────────────────────────────────────
alter table businesses        enable row level security;
alter table business_users    enable row level security;
alter table projects          enable row level security;
alter table generations       enable row level security;
alter table hidden_categories enable row level security;
alter table hidden_options    enable row level security;
alter table custom_options    enable row level security;
alter table shares            enable row level security;

-- ─── businesses ──────────────────────────────────────────────────────────────
create policy "businesses: members can read own"
  on businesses for select
  using (id = auth_business_id());

create policy "businesses: owners can update own"
  on businesses for update
  using (id = auth_business_id());

-- ─── business_users ──────────────────────────────────────────────────────────
-- Users can only see their own row (needed for auth_business_id to bootstrap).
create policy "business_users: read own row"
  on business_users for select
  using (user_id = auth.uid());

-- ─── projects ────────────────────────────────────────────────────────────────
create policy "projects: all ops for own business"
  on projects for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());

-- ─── generations ─────────────────────────────────────────────────────────────
create policy "generations: all ops for own business"
  on generations for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());

-- ─── hidden_categories ───────────────────────────────────────────────────────
create policy "hidden_categories: all ops for own business"
  on hidden_categories for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());

-- ─── hidden_options ──────────────────────────────────────────────────────────
create policy "hidden_options: all ops for own business"
  on hidden_options for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());

-- ─── custom_options ──────────────────────────────────────────────────────────
create policy "custom_options: all ops for own business"
  on custom_options for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());

-- ─── shares ──────────────────────────────────────────────────────────────────
-- Authenticated users can manage their own business's shares.
create policy "shares: all ops for own business"
  on shares for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());

-- Anyone (including anonymous) can read shares that are marked public.
-- Multiple SELECT policies are OR'd together in Postgres RLS.
create policy "shares: public read"
  on shares for select
  using (is_public = true);
