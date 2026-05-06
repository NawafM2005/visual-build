-- Lets the top-level "Custom" tab persist a generation with no category at
-- all (neither built-in nor custom_category_id). The freeform text is the
-- entire instruction; custom_prompt_text carries it.

alter table generations drop constraint if exists generations_category_check;

alter table generations add constraint generations_category_check check (
  (category_id is not null and custom_category_id is null) or
  (category_id is null and custom_category_id is not null) or
  (category_id is null and custom_category_id is null and custom_prompt_text is not null)
);
