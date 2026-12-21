# 07: Go live

Deploy, and switch from test keys to live keys. The guide: Part 7 of the series.

## The prompt

```text
Using the Firma.dev docs and the Cloudflare and OpenNext docs, prepare this Next.js app for
Cloudflare Workers with a Supabase cloud database. Read every secret at runtime, never at
build time, and refuse to deploy while a local env file with real values (such as .env or
.env.local) exists in the project. Keep .env.example.
Add a FIRMA_KEY_MODE switch for the workspace keys of new customers, and a script that
moves existing customers to their live keys with a dry run by default.
```

## Check when Claude Code is done

- The production build contains no keys and no local URLs. Search the build output for them.
- Every secret comes from your host at runtime.
- The key switch script changes nothing until you pass `--apply`.

This prompt follows the repo's `DEPLOY.md`. We will update it after the first deploy to real accounts.
