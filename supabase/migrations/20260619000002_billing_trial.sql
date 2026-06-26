-- Billing + 14-day free trial state on each business.
--
-- New businesses auto-start a 14-day trial; after it ends they are hard-blocked
-- from generating (enforced in the API) until marked 'active'. Activation is
-- manual for now (founder flips status in /admin after payment); a Stripe
-- webhook will automate it later.

alter table businesses
  add column subscription_status text not null default 'trialing'
    check (subscription_status in ('trialing', 'active', 'canceled')),
  add column trial_ends_at timestamptz not null default (now() + interval '14 days');

-- Existing businesses predate the trial system — keep them active so no current
-- user gets locked out. (New rows still default to 'trialing'.)
update businesses set subscription_status = 'active';

-- Security: subscription_status / trial_ends_at must only be writable by the
-- service-role admin client, never by the owner themselves (otherwise an owner
-- could grant themselves free access). Remove the broad owner UPDATE policy;
-- business rows are now mutated only via service-role (which bypasses RLS).
drop policy if exists "businesses: owners can update own" on businesses;
