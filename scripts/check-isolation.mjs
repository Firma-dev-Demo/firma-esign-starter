// Part 5: prove that one customer's key cannot reach another customer's workspace.
//   node --env-file=.env.local scripts/check-isolation.mjs
// Takes the first two customers from Supabase and tries three cross-tenant calls with customer A's key.
// Every call should fail. Reads only; it creates nothing.
import { createClient } from "@supabase/supabase-js";
import { FirmaClient } from "@firma-dev/sdk";

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: customers } = await db.from("customers").select("*").eq("setup_status", "ready").order("created_at").limit(2);
if (!customers || customers.length < 2) throw new Error("Create two customers in the app first.");
const [a, b] = customers;

const asA = new FirmaClient({ apiKey: a.firma_api_key });
const asB = new FirmaClient({ apiKey: b.firma_api_key });
const { results: bTemplates } = await asB.templates.listTemplates({ page_size: 1 });
if (!bTemplates[0]) throw new Error(`${b.name} has no template to test with.`);
const bTemplate = bTemplates[0].id;

async function expectFailure(label, call) {
  try {
    await call();
    console.log(`FAIL     ${label}: the call worked`);
  } catch (err) {
    console.log(`ok       ${label}: ${err.statusCode ?? "?"} ${err.body?.error ?? err.message}`);
  }
}

// Control: A's key works on A's own workspace, so a failure below means isolation, not a bad key.
const { results: aTemplates } = await asA.templates.listTemplates({ page_size: 1 });
console.log(`control  ${a.name}'s key lists its own templates: ${aTemplates.length} found`);

console.log(`Using the key of ${a.name} against the workspace of ${b.name}:`);
await expectFailure("read the template", () => asA.templates.getTemplate({ id: bTemplate }));
await expectFailure("mint an editor JWT for it", () =>
  asA.jwtManagement.generateTemplateToken({ companies_workspaces_templates_id: bTemplate }),
);
await expectFailure("read the workspace settings", () =>
  asA.workspaceSettings.getWorkspaceSettings({ workspace_id: b.firma_workspace_id }),
);
