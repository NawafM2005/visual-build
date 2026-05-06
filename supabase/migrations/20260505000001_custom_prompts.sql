-- Stage 22 — Custom prompt textbox option
-- Adds an ad-hoc custom_prompt_text column on generations and broadens the
-- option check constraint so a generation can be backed by a built-in option,
-- a saved custom option, OR a one-off freeform prompt.

alter table generations add column custom_prompt_text text;

alter table generations drop constraint if exists generations_option_check;

alter table generations add constraint generations_option_check check (
  (option_id is not null and custom_option_id is null and custom_prompt_text is null) or
  (option_id is null and custom_option_id is not null and custom_prompt_text is null) or
  (option_id is null and custom_option_id is null and custom_prompt_text is not null)
);
