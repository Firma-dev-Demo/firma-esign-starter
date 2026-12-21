// Part 7: switch every customer's stored workspace key between test and live.
// Dry run by default. Prints counts only, never keys.
//   node --env-file=PATH scripts/switch-keys.mjs --to live            (dry run)
//   node --env-file=PATH scripts/switch-keys.mjs --to live --apply    (writes)
// PATH decides which database and admin key it uses: .env.local is your LOCAL Supabase.
// For production, use a file OUTSIDE the project (env files inside it get bundled, see DEPLOY.md).
import { createClient } from "@supabase/supabase-js";
import { FirmaClient } from "@firma-dev/sdk";

const to = process.argv[process.argv.indexOf("--to") + 1];
const apply = process.argv.includes("--apply");
if (!["live", "test"].includes(to)) throw new Error('Use --to live or --to test');

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const admin = new FirmaClient({ apiKey: process.env.FIRMA_ADMIN_API_KEY }); // GET /workspaces/{id} returns both keys

const { data: customers, error } = await db.from("customers").select("id, name, firma_workspace_id, firma_api_key");
if (error) throw error;

let changed = 0, same = 0, written = 0;
process.on("uncaughtException", (e) => {
  console.error(`Stopped with an error after ${written} customer(s) were written: ${e.message}`);
  process.exit(1);
});
for (const c of customers) {
  const ws = await admin.workspaces.getWorkspace({ id: c.firma_workspace_id });
  const key = to === "live" ? ws.api_key : ws.test_api_key;
  if (!key) throw new Error(`No ${to} key returned for ${c.name}`);
  if (key === c.firma_api_key) { same++; continue; }
  changed++;
  if (apply) {
    const { error: e } = await db.from("customers").update({ firma_api_key: key }).eq("id", c.id);
    if (e) throw e;
    written++;
  }
}
console.log(`${customers.length} customers: ${changed} to switch to ${to}, ${same} already ${to}.${apply ? " Applied." : " Dry run: nothing written. Add --apply to write."}`);
console.log("Also set FIRMA_KEY_MODE, FIRMA_API_KEY (demo workspace) and the webhook setup for production. See DEPLOY.md.");
