-- Every Firma.dev webhook event we accepted. The unique id makes retries harmless:
-- Firma.dev retries with the same event id, and a second insert fails.
create table public.webhook_events (
  id text primary key,              -- the event's payload id
  type text not null,
  signing_request_id text,
  received_at timestamptz not null default now(),
  payload jsonb not null
);

alter table public.webhook_events enable row level security;
