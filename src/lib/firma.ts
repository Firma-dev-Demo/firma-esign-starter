import "server-only";
import { FirmaClient } from "@firma-dev/sdk";
import { lazy } from "@/lib/lazy";

export const FIRMA_API_URL = "https://api.firma.dev/functions/v1/signing-request-api";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Copy .env.example to .env.local and fill it in.`);
  return value;
}

// Part 7: which workspace key new customers get. "test" while building (no credits, watermarked),
// "live" in production. Existing customers are switched with scripts/switch-keys.mjs.
export const FIRMA_KEY_MODE: "test" | "live" = process.env.FIRMA_KEY_MODE === "live" ? "live" : "test";

// Parts 1 to 4: the demo workspace. The key never reaches the browser.
export const firma = lazy(() => new FirmaClient({ apiKey: required("FIRMA_API_KEY") }));

// Part 5: the account admin key (your protected workspace). Only for account-wide work:
// creating workspaces and copying templates between them.
export const firmaAdmin = lazy(() => new FirmaClient({ apiKey: required("FIRMA_ADMIN_API_KEY") }));

// Part 5: a client scoped to one customer's workspace.
export function firmaFor(apiKey: string) {
  return new FirmaClient({ apiKey });
}

// Raw call for endpoints the SDK (0.5.0) does not cover yet.
export async function firmaFetch(apiKey: string, path: string, init: { method: string; body?: unknown }) {
  const res = await fetch(`${FIRMA_API_URL}${path}`, {
    method: init.method,
    headers: { Authorization: apiKey, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Firma.dev ${init.method} ${path} failed: ${res.status} ${JSON.stringify(data)}`);
  return data;
}
