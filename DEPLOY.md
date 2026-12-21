# Going live: Supabase cloud + Cloudflare Workers

This is Part 7 of the series. The Cloudflare build was run locally in Cloudflare's runtime
(`wrangler dev`), from a clean copy with no env files. The key switch was run as a dry run only.
The steps marked **(account)** need your own Supabase and Cloudflare accounts. Parts 1 and 3 were
run on real accounts on 2026-12-20, with test keys; the switch to live keys (part 2) was not.

## 1. Database: Supabase cloud (account)

1. Create a project at supabase.com. Pick an EU region if your customers are in the EU.
2. Link this repo to it and push the migrations in `supabase/migrations`. `db push` targets the
   local database unless you pass `--remote`:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push --remote
   ```

   This copies the schema only. Customers and contracts from your local database are not copied.
3. In the project's API settings, copy the **Project URL** and the **secret key**.
   The browser never talks to Supabase in this app, so you do not need the publishable key.

## 2. Firma.dev: from test to live

1. Buy credits in the Firma.dev dashboard. Live sends use credits (€0.049, about 5¢ US, per
   envelope); test keys use none. The home page shows the balance, read with the admin key.
2. Use the **live** keys:
   - `FIRMA_ADMIN_API_KEY`: the live key of your protected workspace.
   - `FIRMA_API_KEY`: the live key of the demo workspace. It is required: the home page lists
     its templates, and new customers get a copy of its first template.
   - `FIRMA_KEY_MODE=live`, so new customers get their workspace's live key.
3. Customers you created while testing have test keys stored. Switch them with the script
   (dry run first; it prints counts only). Point it at the production database and admin key
   with an env file **outside** the project folder (env files inside it get bundled, see part 3):

   ```bash
   node --env-file=../firma-starter-production.env scripts/switch-keys.mjs --to live
   node --env-file=../firma-starter-production.env scripts/switch-keys.mjs --to live --apply
   ```

   With `.env.local` it would change your local database instead.
4. Webhooks for customers: set `PUBLIC_BASE_URL` to your deployed URL, then click
   "Re-run setup" on each customer page. It adds what is missing, including the webhook at the
   new URL. Check that `webhook_enabled` is on for each workspace: with it off, Firma.dev drops
   events and shows no failures.
5. Webhook for the demo workspace (Parts 1 to 4): run `scripts/setup-webhook.mjs <workspace id>
   <PUBLIC_BASE_URL>` with that workspace's key (it turns on `webhook_enabled`, registers
   `PUBLIC_BASE_URL` + `/api/firma-webhook` and sends a test delivery), or do the same in the
   Firma.dev dashboard under Settings > Webhooks. Use that workspace's signing secret as
   `FIRMA_WEBHOOK_SECRET`. If you rotate the secret (`setup-webhook.mjs <id> secret`), set the new
   value in Cloudflare too.

## 3. App: Cloudflare Workers (account)

Before the first deploy, register a `workers.dev` subdomain for the account (Cloudflare dashboard,
Workers onboarding). Without one, the first deploy stops with "You need to register a workers.dev
subdomain". The starter's upload is about 6.1 MB (1.2 MB gzip). Cloudflare limits a Worker to
64 MiB uncompressed on both the free and paid plans, so the free plan is enough. When `npx wrangler login` sends you back from the browser, the page may say that
localhost refused the connection: the terminal's "Successfully logged in" is what counts.

1. Put the non-secret settings in `wrangler.jsonc` under `"vars"`:
   `SUPABASE_URL`, `PUBLIC_BASE_URL`, `FIRMA_KEY_MODE`. `PUBLIC_BASE_URL` is
   `https://<worker name>.<your subdomain>.workers.dev`, where the Worker name is `"name"` in
   the same file.
2. Store every secret in Cloudflare, never in a file:

   ```bash
   npx wrangler login
   npx wrangler secret put FIRMA_ADMIN_API_KEY
   npx wrangler secret put FIRMA_API_KEY
   npx wrangler secret put FIRMA_WEBHOOK_SECRET
   npx wrangler secret put SUPABASE_SECRET_KEY
   ```

   Each command asks for the value; paste it at the prompt. Before the first deploy the Worker
   does not exist yet, and Wrangler asks whether to create it; we deployed first and added the
   secrets after. If you pipe a value in instead and the
   pipe is empty (for example, the file is not in the current folder), Wrangler only warns "No
   secret value was provided on stdin" and saves an empty secret. Check every output.

3. Build and deploy **from a clean checkout** (for example in CI):

   ```bash
   npm run cf:deploy
   ```

   `cf:deploy` first runs `scripts/check-deploy-env.mjs`, which refuses to build while any
   `.env*` file other than `.env.example` is in the project. OpenNext copies the values of
   `.env`, `.env.local`, `.env.production`, `.env.development` and their `.local` versions into
   the Worker bundle (`.open-next/cloudflare/next-env.mjs`) as fallbacks, so local keys would be
   uploaded inside the Worker code. For the same reason, never run `wrangler deploy` or
   `opennextjs-cloudflare deploy` on a `.open-next` folder built by `npm run cf:preview`.

## Checklist before the first live send

- [ ] Migrations pushed with `npx supabase db push --remote`.
- [ ] Live keys in Cloudflare secrets; `FIRMA_KEY_MODE=live`; built from a clean checkout.
- [ ] Credits bought; balance shows on the home page.
- [ ] Test customers switched with `switch-keys.mjs --apply`, against the production database.
- [ ] `PUBLIC_BASE_URL` set; "Re-run setup" clicked for each customer; demo workspace webhook
      registered; `webhook_enabled` on for every workspace.
- [ ] Every template you send has a signature field (the app refuses templates without one).
- [ ] Signers get real emails, in live and in test mode, unless `send_signing_email` is `false`
      (this app sets it to `false` because it shows the signing page itself).
- [ ] Add login and per-customer access control. This starter has none, by design.
- [ ] Encrypt stored workspace keys (for example Supabase Vault) instead of plain text.

## Things learned the hard way

- `cacheComponents: true` (the create-next-app default for Next.js 16) made every page hang
  in `wrangler dev` with OpenNext 1.21.2. It is off in `next.config.ts`.
- `NEXT_PUBLIC_*` values are baked into the build, server code included. The Supabase URL is
  `SUPABASE_URL` so it comes from Cloudflare at runtime.
- Clients are created on first use (`src/lib/lazy.ts`), because `next build` loads every
  module and the env values only exist at runtime on Cloudflare.
- The sample PDF ships inside the code (`src/lib/sample-pdf.ts`), so the Worker does not need
  the `samples/` folder.
