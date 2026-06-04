-- Enable Supabase Realtime for the four category-related tables so mobile
-- and web clients receive postgres_changes events when a teammate edits
-- visibility or adds/removes a custom option or category.
--
-- RLS policies on these tables (20260429000002_rls.sql + the custom_categories
-- migration) already scope SELECT to the user's business_id, which is the
-- gate Realtime uses when deciding what to deliver — so subscribers only see
-- their own business's changes.

alter publication supabase_realtime
  add table public.hidden_categories;
alter publication supabase_realtime
  add table public.hidden_options;
alter publication supabase_realtime
  add table public.custom_categories;
alter publication supabase_realtime
  add table public.custom_options;
