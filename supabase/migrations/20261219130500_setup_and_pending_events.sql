-- Onboarding has several steps. Track where a customer is, so a failed step can be retried.
alter table public.customers add column setup_status text not null default 'ready'
  check (setup_status in ('setting_up', 'ready', 'failed'));
alter table public.customers add column setup_error text;

-- A webhook can arrive before our contract row exists (create-and-send returns, then we insert).
-- Such events are stored with applied = false and replayed right after the contract is saved.
alter table public.webhook_events add column applied boolean not null default true;
create index webhook_events_pending on public.webhook_events (signing_request_id) where not applied;
