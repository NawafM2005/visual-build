-- Tamper-proof monthly generation counter.
-- Row count in `generations` is unsafe for billing because rows can be deleted
-- (manually or via project cascade). This table is the source of truth instead:
-- incremented atomically on each successful generation, never decremented.

create table monthly_usage (
  business_id uuid not null references businesses(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  month_start date not null,
  used        int not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (business_id, user_id, month_start)
);
create index monthly_usage_biz_month_idx on monthly_usage(business_id, month_start);

alter table monthly_usage enable row level security;
create policy "members read own business usage"
  on monthly_usage for select
  using (business_id = auth_business_id());
-- Writes only via service role (admin client) — no INSERT/UPDATE policy.

-- Atomic increment used by /api/generate.
create or replace function increment_monthly_usage(p_business_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  insert into monthly_usage (business_id, user_id, month_start, used)
  values (p_business_id, p_user_id, date_trunc('month', current_date)::date, 1)
  on conflict (business_id, user_id, month_start)
  do update set used = monthly_usage.used + 1, updated_at = now();
end;
$$;

revoke all on function increment_monthly_usage(uuid, uuid) from public;
grant execute on function increment_monthly_usage(uuid, uuid) to service_role;

-- Seed current and previous month from existing rows so counts stay continuous.
insert into monthly_usage (business_id, user_id, month_start, used)
select business_id, created_by,
       date_trunc('month', current_date)::date,
       count(*)::int
  from generations
 where created_by is not null
   and created_at >= date_trunc('month', current_date)
 group by business_id, created_by;

insert into monthly_usage (business_id, user_id, month_start, used)
select business_id, created_by,
       date_trunc('month', current_date - interval '1 month')::date,
       count(*)::int
  from generations
 where created_by is not null
   and created_at >= date_trunc('month', current_date - interval '1 month')
   and created_at <  date_trunc('month', current_date)
 group by business_id, created_by;
