import "server-only";
import { createClient } from "@supabase/supabase-js";
import { lazy } from "@/lib/lazy";

// Server-only Supabase client. The secret key bypasses row level security,
// so it must never reach the browser.
// Not NEXT_PUBLIC_: Next.js bakes NEXT_PUBLIC_* values into the build, and this one must
// come from the runtime (Cloudflare vars) so production does not point at local Supabase.
export const db = lazy(() => {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("SUPABASE_URL or SUPABASE_SECRET_KEY is missing. See .env.example.");
  return createClient(url, secret, { auth: { persistSession: false } });
});

export type Contract = {
  id: string;
  name: string;
  signer_name: string;
  signer_email: string;
  firma_signing_request_id: string;
  firma_signer_id: string | null;
  status: string;
  created_at: string;
  completed_at: string | null;
  customer_id: string | null;
};

// Part 5: one row per customer, each with its own Firma.dev workspace.
export type Customer = {
  id: string;
  name: string;
  brand_color: string;
  firma_workspace_id: string;
  firma_api_key: string;
  firma_webhook_secret: string | null;
  setup_status: "setting_up" | "ready" | "failed";
  setup_error: string | null;
  created_at: string;
};
