# 01: Set up the project

A server-side Firma.dev client and a first API call. The guide: Part 1 of the series.

## The prompt

```text
Using the Firma.dev docs, add the official TypeScript SDK to this Next.js app.
Create a server-only client in src/lib/firma.ts that reads FIRMA_API_KEY.
On the home page, list the templates in the workspace, rendered per request.
```

## Check when Claude Code is done

- The home page shows your workspace's template count.
- `FIRMA_API_KEY` appears in no client component and has no `NEXT_PUBLIC_` prefix.
- The page renders per request. With Cache Components on, the Firma.dev call sits in its own async component inside `Suspense`.
