-- Quote estimator table — stores per-generation, per-country materials + labor
-- breakdowns produced by /api/estimate. Cached by (generation_id, country) so
-- re-requesting the same combo skips a Gemini vision call.

create table estimates (
  id              uuid primary key default gen_random_uuid(),
  generation_id   uuid not null references generations(id) on delete cascade,
  business_id     uuid not null references businesses(id) on delete cascade,
  country         text not null check (country in ('US','CA')),
  area_sq_ft      numeric not null check (area_sq_ft > 0),
  confidence      text not null default 'normal' check (confidence in ('normal','low')),
  materials_json  jsonb not null,
  labor_low       numeric not null,
  labor_high      numeric not null,
  total_low       numeric not null,
  total_high      numeric not null,
  currency        text not null,
  created_at      timestamptz not null default now(),
  unique (generation_id, country)
);

create index estimates_business_id_idx on estimates(business_id);
create index estimates_generation_id_idx on estimates(generation_id);

alter table estimates enable row level security;

create policy "estimates: all ops for own business"
  on estimates for all
  using (business_id = auth_business_id())
  with check (business_id = auth_business_id());
