# Firma.dev rules

Rules for any project that calls the Firma.dev API. Learned while building the Firma.dev e-signature starter.

## Before you write code

- Look up every Firma.dev endpoint and parameter with the `firma-docs` MCP server before you write or change a call. Do not write Firma.dev code from memory.
- Use the official SDK (`@firma-dev/sdk`) where it has a method. Where it has none, call the endpoint with `fetch` and send the raw key in the `Authorization` header (`Bearer` is optional).

## Keys

- API keys are server-only. Never expose a key to the browser, and never put it in a variable your framework bundles into client code (for example `NEXT_PUBLIC_*`).
- Use the test key while building. Test requests use no credits, but they still email real recipients (the subject starts with `[TEST]`). Use your own address, or set `settings.send_signing_email` to `false` and open the signing link yourself.
- One Firma.dev workspace per customer. Store each workspace's key server-side, next to the customer record, and use that key for that customer's templates and signing requests. Those calls have no `workspace_id` field. The account admin key creates workspaces and copies templates between them.

## Sending

- Pass `{ maxRetries: 0 }` on create-and-send. The SDK retries POSTs after a 408, 429 or 5xx by default, and create-and-send has no idempotency key, so a retry can send the same envelope twice. Retry a 429 yourself after `Retry-After`.
- Treat a 500, a 409 `SEND_*` or `ALREADY_SENT`, or a timeout as "may already be sent". Never retry those automatically; check the signing request first.
- Refuse a template that has no signature field before you send it.
- `settings.send_signing_email: false` only skips the email. The request is still sent, and with a live key it is billed.

## Embedding

- Mint the template editor JWT on the server, for one template. The browser gets only the JWT.
- Embed signing with an iframe to `https://app.firma.dev/signing/{signing_request_user_id}`. Check `event.origin === "https://app.firma.dev"` before you trust a postMessage.

## Webhooks

- Verify `X-Firma-Signature` (and `X-Firma-Signature-Old` during a rotation) against the raw request body, with a 5-minute window in both directions.
- Store each event id. Update your data first, record the event second, and answer with a non-2xx status if the update fails, so Firma.dev retries.
- A webhook can arrive before your database row exists. Keep such events as pending and apply them after the insert.
- A workspace webhook needs its own switch and the workspace master switch (`webhook_enabled`). The test delivery skips the master switch, so a passing test does not prove that real events will arrive.

## Status words

- create-and-send returns `status: "sent"`, `GET /signing-requests/{id}` returns flags, and `GET /signing-requests/status` returns its own words. Map all three to one set in your database.
