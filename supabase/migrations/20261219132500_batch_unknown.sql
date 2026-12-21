-- "unknown": the envelope may or may not exist (timeout, 5xx, send conflict) or it exists but our
-- database write failed. Such rows are never retried automatically; a person checks them first.
alter table public.batch_items drop constraint batch_items_status_check;
alter table public.batch_items add constraint batch_items_status_check
  check (status in ('pending', 'sending', 'sent', 'failed', 'unknown'));
-- The Firma.dev signing request id, when Firma.dev told us one (helps the manual check).
alter table public.batch_items add column firma_signing_request_id text;
