@AGENTS.md

# Firma.dev e-signature starter

A Next.js app that adds e-signatures to a multi-tenant SaaS with the Firma.dev API.

## Rules for Firma.dev code

- Before you write or change any Firma.dev call, look it up with the `firma-docs` MCP server. Do not write Firma.dev code from memory.
- Use the official SDK (`@firma-dev/sdk`) through `src/lib/firma.ts`. Do not build raw `fetch` calls unless the SDK has no method for the endpoint.
- The API key is server-only. Never import `src/lib/firma.ts` from a client component, and never prefix the key with `NEXT_PUBLIC_`.
- If you call the API without the SDK, send the raw key in the `Authorization` header. (`Bearer` is optional per the auth guide; this repo sends the raw key.)
- Use the **test** key while building. Test requests still email real recipients (subject starts with `[TEST]`), so use your own address or set `settings.send_signing_email` to `false` and open the signing link yourself.
- Verify the webhook signature on every incoming webhook before you trust the payload.
- One Firma.dev workspace per customer. Store the workspace ID and its keys server-side, next to the customer record.

## Local setup

1. `cp .env.example .env.local` and add your Firma.dev test key.
2. Start Docker, then `npx supabase start`. Copy the API URL and the secret key from `npx supabase status` into `.env.local`.
3. `npm run dev`
