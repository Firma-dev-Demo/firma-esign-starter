-- Part 6: send one contract to many signers for one client (agency use case).
-- Firma.dev sends one signing request per call, so a batch is many create-and-send calls, one row each.
create table public.batches (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  name text not null,
  source text not null,              -- a template id, or "sample"
  created_at timestamptz not null default now()
);
alter table public.batches enable row level security;

create table public.batch_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id),
  first_name text not null,
  last_name text not null,
  email text not null,
  -- pending -> sending -> sent | failed. "sending" that never finishes is "unknown":
  -- the envelope may or may not exist, so it is never retried automatically.
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts int not null default 0,
  contract_id uuid references public.contracts(id),
  error text,
  updated_at timestamptz not null default now(),
  unique (batch_id, email)          -- the same signer twice in one batch is a mistake
);
alter table public.batch_items enable row level security;
