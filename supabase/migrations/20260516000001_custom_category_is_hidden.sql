-- Custom categories can now be hidden from the picker without being deleted.
-- Mirrors the per-business visibility we already have for built-in categories
-- (hidden_categories table); for custom categories a column on the row itself
-- is simpler since they're already per-business via business_id.

alter table custom_categories
  add column if not exists is_hidden boolean not null default false;
