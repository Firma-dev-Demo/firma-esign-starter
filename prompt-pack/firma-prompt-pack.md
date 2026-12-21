# Firma.dev prompt pack for Claude Code (all files in one)

---

<!-- README.md -->

## Firma.dev prompt pack for Claude Code

The prompts from our guide series on building an e-signature app with Claude Code and Firma.dev, one per part, plus a house rules file and a review prompt for a second Claude Code agent. They work in this repo, and they work in your own project with a different stack: swap the file paths and framework names, and keep the Firma.dev parts.

### What is in here

| File | What it is |
| --- | --- |
| `CLAUDE.md` | Firma.dev rules for any project. Copy it into your repo root, or merge it into your own `CLAUDE.md`. |
| `00-mcp-servers.md` | Connect Claude Code to the Firma.dev Docs and API MCP servers. Do this first. |
| `01-setup.md` to `07-go-live.md` | One prompt per part, with what to check when Claude Code is done. |
| `checker.md` | A read-only review prompt for a second Claude Code agent. Run it after each part. |
| `firma-prompt-pack.md` | Everything above in one file. |

### How to use it

1. Connect the MCP servers (`00-mcp-servers.md`) and add `CLAUDE.md` to your project.
2. Use your Firma.dev test key while you build. Test mode uses no credits and watermarks every document, but it still emails real recipients.
3. Run the prompts in order. Each one builds on the last, and you can also take only the part you need.
4. After each part, run the checks listed under the prompt, then run `checker.md` in a fresh Claude Code session.

Most prompts send Claude Code to the Firma.dev docs or a named guide first, so it looks up endpoints and paramters before it writes code.

The full guides: https://firma.dev/insights/build-your-own-e-signature-app

Get started with Firma.dev for free, no credit card required: https://app.firma.dev

---

<!-- 00-mcp-servers.md -->

## 00: Connect Claude Code to Firma.dev

Firma.dev runs two MCP servers. The Docs server lets Claude Code look up endpoints and parameters before it writes code. The API server lets it work with your account directly.

Add them to `.mcp.json` at the root of your project:

```json
{
  "mcpServers": {
    "firma-docs": { "type": "http", "url": "https://docs.firma.dev/mcp" },
    "firma-api": { "type": "http", "url": "https://mcp.firma.dev/mcp" }
  }
}
```

Or from the terminal:

```bash
claude mcp add --transport http --scope project firma-docs https://docs.firma.dev/mcp
claude mcp add --transport http --scope project firma-api https://mcp.firma.dev/mcp
```

Start Claude Code in the project, approve the two project servers, then run `/mcp` and sign in to the API server in the browser.

---

<!-- CLAUDE.md -->

## Firma.dev rules

Rules for any project that calls the Firma.dev API. Learned while building the Firma.dev e-signature starter.

### Before you write code

- Look up every Firma.dev endpoint and parameter with the `firma-docs` MCP server before you write or change a call. Do not write Firma.dev code from memory.
- Use the official SDK (`@firma-dev/sdk`) where it has a method. Where it has none, call the endpoint with `fetch` and send the raw key in the `Authorization` header (`Bearer` is optional).

### Keys

- API keys are server-only. Never expose a key to the browser, and never put it in a variable your framework bundles into client code (for example `NEXT_PUBLIC_*`).
- Use the test key while building. Test requests use no credits, but they still email real recipients (the subject starts with `[TEST]`). Use your own address, or set `settings.send_signing_email` to `false` and open the signing link yourself.
- One Firma.dev workspace per customer. Store each workspace's key server-side, next to the customer record, and use that key for that customer's templates and signing requests. Those calls have no `workspace_id` field. The account admin key creates workspaces and copies templates between them.

### Sending

- Pass `{ maxRetries: 0 }` on create-and-send. The SDK retries POSTs after a 408, 429 or 5xx by default, and create-and-send has no idempotency key, so a retry can send the same envelope twice. Retry a 429 yourself after `Retry-After`.
- Treat a 500, a 409 `SEND_*` or `ALREADY_SENT`, or a timeout as "may already be sent". Never retry those automatically; check the signing request first.
- Refuse a template that has no signature field before you send it.
- `settings.send_signing_email: false` only skips the email. The request is still sent, and with a live key it is billed.

### Embedding

- Mint the template editor JWT on the server, for one template. The browser gets only the JWT.
- Embed signing with an iframe to `https://app.firma.dev/signing/{signing_request_user_id}`. Check `event.origin === "https://app.firma.dev"` before you trust a postMessage.

### Webhooks

- Verify `X-Firma-Signature` (and `X-Firma-Signature-Old` during a rotation) against the raw request body, with a 5-minute window in both directions.
- Store each event id. Update your data first, record the event second, and answer with a non-2xx status if the update fails, so Firma.dev retries.
- A webhook can arrive before your database row exists. Keep such events as pending and apply them after the insert.
- A workspace webhook needs its own switch and the workspace master switch (`webhook_enabled`). The test delivery skips the master switch, so a passing test does not prove that real events will arrive.

### Status words

- create-and-send returns `status: "sent"`, `GET /signing-requests/{id}` returns flags, and `GET /signing-requests/status` returns its own words. Map all three to one set in your database.

---

<!-- 01-setup.md -->

## 01: Set up the project

A server-side Firma.dev client and a first API call. The guide: Part 1 of the series.

### The prompt

```text
Using the Firma.dev docs, add the official TypeScript SDK to this Next.js app.
Create a server-only client in src/lib/firma.ts that reads FIRMA_API_KEY.
On the home page, list the templates in the workspace, rendered per request.
```

### Check when Claude Code is done

- The home page shows your workspace's template count.
- `FIRMA_API_KEY` appears in no client component and has no `NEXT_PUBLIC_` prefix.
- The page renders per request. With Cache Components on, the Firma.dev call sits in its own async component inside `Suspense`.

---

<!-- 02-templates.md -->

## 02: Templates and the embedded editor

Your users upload a contract and place the fields themselves. The guide: Part 2 of the series.

### The prompt

```text
Using the Firma.dev docs, add a server action that uploads a PDF or DOCX as a template,
then an edit page that mints a template JWT on the server and mounts the embeddable
template editor in a client component. The API key must stay on the server.
```

### Check when Claude Code is done

- Upload a PDF and the editor opens with it.
- The browser receives only the JWT, never the API key.
- Next.js server actions accept 1 MB by default. Raise `experimental.serverActions.bodySizeLimit` for real contract PDFs.

---

<!-- 03-send-and-sign.md -->

## 03: Send a contract and sign it in your app

create-and-send and an embedded signing page. The guide: Part 3 of the series.

### The prompt

```text
Using the Firma.dev docs, add a server action that sends a contract with create-and-send
(send_signing_email false, maxRetries 0), saves it in a Supabase contracts table, and
redirects to a page that embeds the signing iframe and listens for signing.completed with
an origin check. Map the GET status flags to a single status word.
```

### Check when Claude Code is done

- A test send opens the signing page in your app, and no email goes out.
- After you sign, the contract row shows one status word, never "[object Object]".
- The message listener ignores any origin other than `https://app.firma.dev`.

---

<!-- 04-webhooks.md -->

## 04: Webhooks, the audit trail and the signed PDF

Status from webhooks, safe retries, and the signed document. The guide: Part 4 of the series.

### The prompt

```text
Using the Firma.dev webhooks guide, add a webhook route that verifies X-Firma-Signature
(and X-Firma-Signature-Old) against the raw body, rejects timestamps older or newer than
5 minutes, stores event ids for idempotency, updates the contract before recording the
event, and keeps events for contracts not saved yet. Add a test script with self-signed
requests, and make sure the workspace master switch webhook_enabled is on.
```

### Check when Claude Code is done

- The test script passes: a valid signature, a duplicate, a wrong secret, a changed body, an old timestamp, a future timestamp and no header.
- Real events arrive after a real send. If only the test delivery arrives, check the workspace master switch.
- The download asks for a fresh `download_url` on every click and refuses a partial snapshot (`is_partial: true`).

---

<!-- 05-multi-tenant.md -->

## 05: One workspace per customer

Isolated, branded workspaces with onboarding you can retry. The guide: Part 5 of the series.

### The prompt

```text
Using the Firma.dev multi-tenant guide, add customers: on signup, create a workspace with
the admin key, store its workspace key server-side, then run setup steps that are safe to
repeat (brand color, copy a starter template with POST /templates/{id}/copy, webhook secret,
webhook_enabled, a webhook per customer URL). Use the customer's key for every call, and
scope webhook updates to that customer's contracts.
```

### Check when Claude Code is done

- One customer's key cannot read another customer's template (404), mint an editor JWT for it (403) or read its settings (403). `scripts/check-isolation.mjs` in the repo checks this.
- Running setup again adds nothing: still one template, and the webhook step skips a URL that already exists.
- The webhook secret is saved the moment it is created. Through the API you can rotate once per hour.

---

<!-- 06-agency.md -->

## 06: The agency version

One contract to each signer on a list, without ever sending twice. The guide: Part 6 of the series.

### The prompt

```text
Add a batch send per customer: parse "First Last, email" lines and validate all of them first,
store one row per signer, claim each row with a conditional update, send with create-and-send
(maxRetries 0, retry only on 429), and sort errors into "failed" (refused, retry allowed) and
"unknown" (may be sent, never retried). Refuse templates without a signature field. Show the
cost as envelopes x €0.049, and refresh statuses with GET /signing-requests/status.
```

### Check when Claude Code is done

- A bad line stops the batch before anything is saved.
- "Retry failed" never touches rows in `unknown` or `sending`.
- A template without a signature field is refused before the first send.

---

<!-- 07-go-live.md -->

## 07: Go live

Deploy, and switch from test keys to live keys. The guide: Part 7 of the series.

### The prompt

```text
Using the Firma.dev docs and the Cloudflare and OpenNext docs, prepare this Next.js app for
Cloudflare Workers with a Supabase cloud database. Read every secret at runtime, never at
build time, and refuse to deploy while a local env file with real values (such as .env or
.env.local) exists in the project. Keep .env.example.
Add a FIRMA_KEY_MODE switch for the workspace keys of new customers, and a script that
moves existing customers to their live keys with a dry run by default.
```

### Check when Claude Code is done

- The production build contains no keys and no local URLs. Search the build output for them.
- Every secret comes from your host at runtime.
- The key switch script changes nothing until you pass `--apply`.

This prompt follows the repo's `DEPLOY.md`. We will update it after the first deploy to real accounts.

---

<!-- checker.md -->

## Checker: an independent review of each part

Run this in a fresh Claude Code session after each part. We used an independent, read-only review like this one during the build and again while we wrote the guides, and it found real bugs: a webhook route that marked events as handled before the update worked, onboarding that could lose a webhook secret, a double-send risk in batch sending, a 1 MB upload limit, and a download route that served a partial PDF. This prompt is the general version.

Give it questions and sources. Do not tell it what you expect it to find.

```text
You are an independent reviewer. Read-only: do not edit any file, do not call any API that
creates or changes data, and never print API keys or secrets.

Review the change for [PART OR FEATURE] in this repo. Sources of truth:
- The code in this repo and its git diff.
- The Firma.dev docs through the firma-docs MCP server, and the OpenAPI spec at
  https://docs.firma.dev/api-reference/openapi.json.
- The SDK types in node_modules/@firma-dev/sdk.

Report, numbered, with evidence for each finding (file and line, or a quote from the docs):
1. Bugs: anything that can send an envelope twice, lose a webhook event, mark work as done
   before it is done, leak a key to the browser or into a build, or cross from one
   customer's workspace into another's.
2. Every Firma.dev call: do the endpoint, parameters and response shape match the docs and
   the spec? CONFIRMED, WRONG or UNVERIFIED.
3. Error handling: which errors are retried, and is each retry safe?
4. Anything a developer would trip over when running it.
```
