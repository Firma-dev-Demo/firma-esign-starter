// Part 7: run before a production build for Cloudflare.
// OpenNext copies the values from .env, .env.local, .env.production, .env.development and their
// .local versions into the Worker bundle (.open-next/cloudflare/next-env.mjs) as fallback values.
// So any key in those files would be uploaded inside the Worker code. Production values belong in
// Cloudflare: `npx wrangler secret put NAME` for secrets, "vars" in wrangler.jsonc for the rest.
import { existsSync } from "node:fs";

const files = [".env", ".env.local", ".env.production", ".env.production.local", ".env.development", ".env.development.local", ".env.test", ".env.test.local"];
const found = files.filter((f) => existsSync(f));
if (found.length) {
  console.error(`Refusing to build for production: ${found.join(", ")} would be bundled into the Worker.`);
  console.error("Build from a clean checkout (for example in CI), or move these files out of the project first.");
  process.exit(1);
}
console.log("No local env files found. Safe to build for Cloudflare.");
