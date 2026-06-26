-- Stripe linkage for webhook-driven subscription state.
--
-- checkout.session.completed carries our client_reference_id (business id) so we
-- can activate on first payment AND record the Stripe customer/subscription ids.
-- Later lifecycle events (subscription updated/deleted, invoice paid/failed) only
-- carry those Stripe ids, so we look the business up by them.

alter table businesses
  add column stripe_customer_id text,
  add column stripe_subscription_id text;

create index if not exists businesses_stripe_subscription_id_idx
  on businesses (stripe_subscription_id);
create index if not exists businesses_stripe_customer_id_idx
  on businesses (stripe_customer_id);

-- Written only by the service-role webhook (the owner UPDATE policy on businesses
-- was dropped in 20260619000002 — business rows are mutated via service-role only).
