-- Default-hidden seed for new businesses.
--
-- Stage 3 of the feature plan added 16 new built-in categories. We want
-- existing businesses to still see only their original categories, and new
-- businesses to start with a focused set of 5 defaults (roof, driveway,
-- front-door, siding, flooring). Every other category is added to
-- hidden_categories on business INSERT so the dashboard isn't overwhelming;
-- users can restore any of them via the Categories tab.
--
-- Approach: a trigger on businesses INSERT seeds hidden_categories with the
-- 16 non-default ids. The default list is intentionally hard-coded in this
-- migration; if the default set changes later, write a new migration with a
-- replacement trigger function.

create or replace function seed_default_hidden_categories()
returns trigger
language plpgsql
as $$
begin
  insert into hidden_categories (business_id, category_id)
  values
    (new.id, 'garage-door'),
    (new.id, 'windows'),
    (new.id, 'exterior-paint'),
    (new.id, 'fence'),
    (new.id, 'walkway'),
    (new.id, 'shutters'),
    (new.id, 'pool'),
    (new.id, 'patio'),
    (new.id, 'deck'),
    (new.id, 'landscaping'),
    (new.id, 'pergola'),
    (new.id, 'carpet'),
    (new.id, 'interior-walls'),
    (new.id, 'stairs'),
    (new.id, 'kitchen-cabinets'),
    (new.id, 'kitchen-countertops')
  on conflict (business_id, category_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_seed_default_hidden_categories on businesses;
create trigger trg_seed_default_hidden_categories
after insert on businesses
for each row
execute function seed_default_hidden_categories();

-- Backfill existing businesses with the new (post-Stage-3) category ids only.
-- Existing businesses already chose what to hide for roof/driveway/front-door/
-- garage-door/windows — we don't touch those. We only add the brand-new ids
-- so the existing business's "everything I had before" experience is preserved.
insert into hidden_categories (business_id, category_id)
select b.id, c.category_id
from businesses b
cross join (
  values
    ('siding'),
    ('exterior-paint'),
    ('fence'),
    ('walkway'),
    ('shutters'),
    ('pool'),
    ('patio'),
    ('deck'),
    ('landscaping'),
    ('pergola'),
    ('flooring'),
    ('carpet'),
    ('interior-walls'),
    ('stairs'),
    ('kitchen-cabinets'),
    ('kitchen-countertops')
) as c(category_id)
on conflict (business_id, category_id) do nothing;
