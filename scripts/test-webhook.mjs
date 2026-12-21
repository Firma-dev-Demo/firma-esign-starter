// Sends signed and unsigned test requests to the local webhook route and checks the answers.
// Run with the dev server up:  node --env-file=.env.local scripts/test-webhook.mjs
import { createHmac } from "node:crypto";

const URL = process.env.WEBHOOK_URL ?? "http://localhost:3000/api/firma-webhook";
const secret = process.env.FIRMA_WEBHOOK_SECRET;
if (!secret) throw new Error("FIRMA_WEBHOOK_SECRET is missing");

const now = () => Math.floor(Date.now() / 1000);
const sign = (body, t = now(), key = secret) => `t=${t},v1=${createHmac("sha256", key).update(`${t}.${body}`).digest("hex")}`;
const post = async (body, signature) => {
  const headers = { "content-type": "application/json" };
  if (signature) headers["x-firma-signature"] = signature;
  const res = await fetch(URL, { method: "POST", headers, body });
  return { status: res.status, json: await res.json().catch(() => null) };
};

// A unique event id per run, for a signing request that is not in the database.
const body = JSON.stringify({
  id: `evt_selftest_${Date.now()}`,
  type: "signing_request.viewed",
  created_at: new Date().toISOString(),
  data: { signing_request: { id: "selftest-request" } },
});

const cases = [
  ["valid signature", () => post(body, sign(body)), (r) => r.status === 200 && !r.json?.duplicate],
  ["same event again", () => post(body, sign(body)), (r) => r.status === 200 && r.json?.duplicate === true],
  ["wrong secret", () => post(body, sign(body, now(), "x".repeat(64))), (r) => r.status === 401],
  ["body changed after signing", () => post(body.replace("viewed", "completed"), sign(body)), (r) => r.status === 401],
  ["timestamp 10 minutes old", () => post(body, sign(body, now() - 600)), (r) => r.status === 401],
  ["timestamp 10 minutes in the future", () => post(body, sign(body, now() + 600)), (r) => r.status === 401],
  ["no signature header", () => post(body, null), (r) => r.status === 401],
];

let failed = 0;
for (const [name, run, ok] of cases) {
  const r = await run();
  const pass = ok(r);
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}  -> ${r.status} ${JSON.stringify(r.json)}`);
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
