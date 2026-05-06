-- Stage 23 — Custom categories per business
-- Adds the custom_categories table and broadens custom_options + generations
-- so both can be tied to a business-defined custom category instead of a
-- built-in one.

create table custom_categories (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references businesses(id) on delete cascade,
  label               text not null,
  target_description  text not null,   -- "the perimeter fence around the yard"
  preserve_hints      text not null,   -- "the house, lawn, sky, neighbors, vehicles"
  is_active           boolean default true,
  created_at          timestamptz default now()
);
create index custom_categories_business_idx on custom_categories(business_id);

alter table custom_categories enable row level security;
create policy "custom_categories: all ops for own business"
  on custom_categories for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());

-- ─── custom_options can now belong to a custom_category ────────────────────
alter table custom_options
  add column custom_category_id uuid references custom_categories(id) on delete cascade;

alter table custom_options
  alter column category_id drop not null;

alter table custom_options
  add constraint custom_options_category_check check (
    (category_id is not null and custom_category_id is null) or
    (category_id is null and custom_category_id is not null)
  );

-- ─── generations can now belong to a custom_category ──────────────────────
alter table generations
  add column custom_category_id uuid references custom_categories(id);

alter table generations
  alter column category_id drop not null;

alter table generations
  add constraint generations_category_check check (
    (category_id is not null and custom_category_id is null) or
    (category_id is null and custom_category_id is not null)
  );
