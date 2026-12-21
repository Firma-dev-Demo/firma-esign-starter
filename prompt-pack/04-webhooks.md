# 04: Webhooks, the audit trail and the signed PDF

Status from webhooks, safe retries, and the signed document. The guide: Part 4 of the series.

## The prompt

```text
Using the Firma.dev webhooks guide, add a webhook route that verifies X-Firma-Signature
(and X-Firma-Signature-Old) against the raw body, rejects timestamps older or newer than
5 minutes, stores event ids for idempotency, updates the contract before recording the
event, and keeps events for contracts not saved yet. Add a test script with self-signed
requests, and make sure the workspace master switch webhook_enabled is on.
```

## Check when Claude Code is done

- The test script passes: a valid signature, a duplicate, a wrong secret, a changed body, an old timestamp, a future timestamp and no header.
- Real events arrive after a real send. If only the test delivery arrives, check the workspace master switch.
- The download asks for a fresh `download_url` on every click and refuses a partial snapshot (`is_partial: true`).
