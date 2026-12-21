// Part 4: connect the demo workspace's webhooks to this app. Uses the workspace key (FIRMA_API_KEY).
//   node --env-file=.env.local scripts/setup-webhook.mjs <workspace id> secret   (1. get a signing secret)
//   node --env-file=.env.local scripts/setup-webhook.mjs <workspace id> https://<your tunnel or domain>
//   node --env-file=.env.local scripts/setup-webhook.mjs <workspace id> off      (turn the webhooks off again)
// The workspace id is the one create-workspace.mjs printed in Part 2. Safe to run again.
import { FirmaClient } from "@firma-dev/sdk";

const API = "https://api.firma.dev/functions/v1/signing-request-api";
const EVENTS = [
  "signing_request.sent",
  "signing_request.viewed",
  "signing_request.completed",
  "signing_request.recipient.signed",
  "signing_request.recipient.declined",
  "signing_request.cancelled",
  "signing_request.expired",
];

const [workspaceId, base] = process.argv.slice(2);
if (!workspaceId || !base) throw new Error("Usage: setup-webhook.mjs <workspace id> <secret | https base URL | off>");
const key = process.env.FIRMA_API_KEY;
const firma = new FirmaClient({ apiKey: key });

// For fields the SDK 0.5.0 types do not cover (webhook_enabled, enabled).
async function raw(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status} ${await res.text()}`);
}

// 1. The signing secret. Rotating creates a new one (and the first one, if the workspace has none).
//    Through the API you can rotate once per hour, so save it right away.
if (base === "secret") {
  const { new_secret } = await firma.webhooks.rotateWorkspaceWebhookSecret({ id: workspaceId });
  console.log(`Add to .env.local, then restart the dev server:\nFIRMA_WEBHOOK_SECRET=${new_secret}`);
  process.exit(0);
}
if (!process.env.FIRMA_WEBHOOK_SECRET) throw new Error("No FIRMA_WEBHOOK_SECRET in .env.local. Run with `secret` first.");

const list = await firma.webhooks.listWebhooks({ workspace_id: workspaceId });
const hooks = (Array.isArray(list) ? list : list.results) ?? [];

if (base === "off") {
  for (const h of hooks) await raw("PUT", `/webhooks/${h.id}`, { enabled: false });
  console.log(`Turned off ${hooks.length} webhook(s). The workspace master switch stays on.`);
  process.exit(0);
}

// 2. The workspace master switch. Without it, real events are dropped and the webhook shows no failures.
//    The webhooks guide documents this field on PATCH /workspaces/{id}; the SDK types do not list it.
await raw("PATCH", `/workspaces/${workspaceId}`, { webhook_enabled: true });

// 3. The webhook itself. A new webhook delivered for us without a separate enable step.
const url = `${base.replace(/\/$/, "")}/api/firma-webhook`;
let hook = hooks.find((h) => h.url === url);
if (hook) await raw("PUT", `/webhooks/${hook.id}`, { enabled: true }); // as the guide documents; the spec lists only url and events
else hook = await firma.webhooks.createWebhook({ url, events: EVENTS, workspace_id: workspaceId });

// 4. A test delivery. It skips the master switch, so it only proves the URL and the secret.
const test = await firma.webhooks.testWebhook({ id: hook.id });
console.log(`Webhook ${hook.id} -> ${url}: test delivery ${test.success ? "OK" : "FAILED"} (${test.status_code})`);
