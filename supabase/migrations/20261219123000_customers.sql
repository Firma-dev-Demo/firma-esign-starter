-- Part 5: one Firma.dev workspace per customer of your SaaS.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand_color text not null default '#0066cc',
  firma_workspace_id text not null unique,
  -- Workspace-scoped keys never leave the server. In production, encrypt these
  -- (for example with Supabase Vault) instead of storing them as plain text.
  firma_api_key text not null,
  firma_webhook_secret text,
  created_at timestamptz not null default now()
);
alter table public.customers enable row level security;

-- Contracts now belong to a customer. Existing demo contracts keep customer_id null.
alter table public.contracts add column customer_id uuid references public.customers(id);
