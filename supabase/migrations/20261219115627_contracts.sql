-- One row per contract sent through Firma.dev.
create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  signer_name text not null,
  signer_email text not null,
  firma_signing_request_id text not null unique,
  firma_signer_id text,             -- signing_request_user_id, used for the embedded signing link
  status text not null default 'sent',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Only the server (secret key) reads and writes contracts. No public access.
alter table public.contracts enable row level security;
