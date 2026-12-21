# Firma.dev e-signature starter

A Next.js app that adds e-signatures to a multi-tenant SaaS with the [Firma.dev](https://firma.dev) API,
built step by step with Claude Code. Each part of the guide series maps to code in this repo.

| Part | What it adds | Main files |
| --- | --- | --- |
| 1 | Project setup, SDK, MCP servers | `src/lib/firma.ts`, `.mcp.json`, `CLAUDE.md` |
| 2 | Templates and the embedded template editor | `src/app/actions.ts`, `src/app/templates/[id]/edit/` |
| 3 | Send and sign inside the app (anchor tags, embedded signing) | `src/lib/send.ts`, `src/app/contracts/[id]/sign/` |
| 4 | Webhooks, audit trail, signed PDF | `src/lib/webhook-handler.ts`, `src/app/api/firma-webhook/`, `src/app/contracts/[id]/` |
| 5 | One Firma.dev workspace per customer, branding, isolation | `src/app/customers/`, `src/lib/tenant.ts` |
| 6 | Agency: one contract to many signers per client | `src/app/customers/[id]/batches/` |
| 7 | Going live on Supabase cloud and Cloudflare Workers | `DEPLOY.md`, `wrangler.jsonc`, `scripts/` |

## Run it locally

You need Node.js 20.9 or later (Next.js 16 requires it), Docker, and a Firma.dev account (free to start, no credit card required).

1. `cp .env.example .env.local` and add your Firma.dev **test** keys (test mode uses no credits).
2. Start Docker, then `npx supabase start` and `npx supabase migration up`.
   Copy the API URL and the secret key from `npx supabase status` into `.env.local`.
3. `npm install` and `npm run dev`, then open http://localhost:3000.

Useful scripts:

- `node scripts/make-sample-contract.mjs`: regenerates the sample PDF with anchor tags.
- `node --env-file=.env.local scripts/test-webhook.mjs`: signed and unsigned webhook tests.
- `node scripts/webhook-proxy.mjs`: exposes only the webhook paths, for a tunnel.
- `npm run cf:preview`: builds for Cloudflare and runs it locally in Wrangler.

## Going live

See [DEPLOY.md](DEPLOY.md).

## Not included on purpose

There is no login. Anyone who can open the app can act as any customer. Add authentication
and per-customer access control before you put real data in it.

## License

MIT. See [LICENSE](LICENSE).
