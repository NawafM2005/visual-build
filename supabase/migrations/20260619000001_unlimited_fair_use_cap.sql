-- Move to the flat "$150/mo, unlimited (fair use)" plan.
-- The per-business cap is no longer a product limit shown to users — it becomes an
-- invisible fair-use ceiling enforced server-side only (PLAN.fairUseCap = 200).
--
-- 1) Raise the column default so newly created businesses get the fair-use ceiling.
-- 2) Bump existing businesses that are below the ceiling up to it, so nobody is held
--    to the old 100/150 wall while we advertise "unlimited".
--    (Non-destructive: any business already set higher is left untouched.)

alter table businesses
  alter column monthly_generation_cap set default 200;

update businesses
  set monthly_generation_cap = 200
  where monthly_generation_cap < 200;
