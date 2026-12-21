# 05: One workspace per customer

Isolated, branded workspaces with onboarding you can retry. The guide: Part 5 of the series.

## The prompt

```text
Using the Firma.dev multi-tenant guide, add customers: on signup, create a workspace with
the admin key, store its workspace key server-side, then run setup steps that are safe to
repeat (brand color, copy a starter template with POST /templates/{id}/copy, webhook secret,
webhook_enabled, a webhook per customer URL). Use the customer's key for every call, and
scope webhook updates to that customer's contracts.
```

## Check when Claude Code is done

- One customer's key cannot read another customer's template (404), mint an editor JWT for it (403) or read its settings (403). `scripts/check-isolation.mjs` in the repo checks this.
- Running setup again adds nothing: still one template, and the webhook step skips a URL that already exists.
- The webhook secret is saved the moment it is created. Through the API you can rotate once per hour.
