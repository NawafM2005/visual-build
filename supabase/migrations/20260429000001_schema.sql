-- VisualBuild schema — Stage 2
-- Run this in the Supabase SQL editor (or via `supabase db push` if using the CLI).

-- ─── businesses ──────────────────────────────────────────────────────────────
create table businesses (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null,
  plan                   text not null default 'standard',
  monthly_generation_cap int  not null default 100,
  created_at             timestamptz default now()
);

-- ─── business_users ──────────────────────────────────────────────────────────
-- One row per Supabase Auth user. A user belongs to exactly one business.
create table business_users (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  role        text not null default 'member',
  created_at  timestamptz default now(),
  constraint business_users_role_check check (role in ('owner', 'member'))
);

-- ─── projects ────────────────────────────────────────────────────────────────
create table projects (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references businesses(id) on delete cascade,
  created_by          uuid references auth.users(id) on delete set null,
  name                text not null,
  original_image_path text not null,
  created_at          timestamptz default now()
);

create index projects_business_id_idx on projects(business_id);

-- ─── custom_options ──────────────────────────────────────────────────────────
-- Must be created before generations (foreign key target).
create table custom_options (
  id                   uuid primary key default gen_random_uuid(),
  business_id          uuid not null references businesses(id) on delete cascade,
  category_id          text not null,
  label                text not null,
  description          text,
  reference_image_path text not null,
  is_active            boolean default true,
  created_at           timestamptz default now()
);

create index custom_options_business_category_idx on custom_options(business_id, category_id);

-- ─── generations ─────────────────────────────────────────────────────────────
create table generations (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects(id) on delete cascade,
  business_id       uuid not null,
  created_by        uuid references auth.users(id) on delete set null,
  category_id       text not null,
  option_id         text,
  custom_option_id  uuid references custom_options(id),
  output_image_path text not null,
  created_at        timestamptz default now(),
  -- exactly one of option_id or custom_option_id must be set
  constraint generations_option_check check (
    (option_id is not null and custom_option_id is null) or
    (option_id is null and custom_option_id is not null)
  )
);

create index generations_business_created_idx on generations(business_id, created_at);

-- ─── hidden_categories ───────────────────────────────────────────────────────
create table hidden_categories (
  business_id uuid references businesses(id) on delete cascade,
  category_id text not null,
  primary key (business_id, category_id)
);

-- ─── hidden_options ──────────────────────────────────────────────────────────
create table hidden_options (
  business_id uuid references businesses(id) on delete cascade,
  category_id text not null,
  option_id   text not null,
  primary key (business_id, category_id, option_id)
);

-- ─── shares ──────────────────────────────────────────────────────────────────
create table shares (
  id            uuid primary key default gen_random_uuid(),
  generation_id uuid not null references generations(id) on delete cascade,
  business_id   uuid not null,
  is_public     boolean default true,
  view_count    int default 0,
  created_at    timestamptz default now()
);
