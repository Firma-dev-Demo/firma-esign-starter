import "server-only";
import { FirmaClient } from "@firma-dev/sdk";
import { lazy } from "@/lib/lazy";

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
