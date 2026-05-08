-- Optional human name on each business_users row.
-- Captured during admin "create business" / "add employee" flows.
-- Falls back to auth.users.email in the UI when null.
alter table business_users add column name text;
