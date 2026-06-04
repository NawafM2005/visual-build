-- Expand the new-business default-visible category set from 5 to 10 so the
-- dashboard demos the app's full range out of the box (structural, hardscape,
-- focal points, color, outdoor living, interior).
--
-- New defaults (10): roof, driveway, front-door, garage-door, windows,
--                    siding, exterior-paint, patio, flooring, kitchen-cabinets
-- Newly hidden (11): fence, walkway, shutters, pool, deck, landscaping,
--                    pergola, carpet, interior-walls, stairs, kitchen-countertops
--
-- This migration:
--   1. Replaces the seed_default_hidden_categories() trigger function with
--      the new shorter hidden list.
--   2. Backfills existing businesses by unhiding the 5 categories that moved
--      from hidden → default (garage-door, windows, exterior-paint, patio,
--      kitchen-cabinets). This intentionally overrides any prior auto-hide,
--      since there's no way to distinguish "user hid this" from "trigger
--      hid this" in the current schema — and the goal here is to make the
--      broader default set visible for everyone, not just new accounts.

create or replace function seed_default_hidden_categories()
returns trigger
language plpgsql
as $$
begin
  insert into hidden_categories (business_id, category_id)
  values
    (new.id, 'fence'),
    (new.id, 'walkway'),
    (new.id, 'shutters'),
    (new.id, 'pool'),
    (new.id, 'deck'),
    (new.id, 'landscaping'),
    (new.id, 'pergola'),
    (new.id, 'carpet'),
    (new.id, 'interior-walls'),
    (new.id, 'stairs'),
    (new.id, 'kitchen-countertops')
  on conflict (business_id, category_id) do nothing;
  return new;
end;
$$;

-- Unhide the 5 categories that moved from hidden → default for every
-- existing business.
delete from hidden_categories
where category_id in (
  'garage-door',
  'windows',
  'exterior-paint',
  'patio',
  'kitchen-cabinets'
);
