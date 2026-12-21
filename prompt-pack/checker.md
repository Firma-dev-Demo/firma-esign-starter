# Checker: an independent review of each part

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
