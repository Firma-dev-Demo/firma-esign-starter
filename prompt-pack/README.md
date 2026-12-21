# Firma.dev prompt pack for Claude Code

The prompts from our guide series on building an e-signature app with Claude Code and Firma.dev, one per part, plus a house rules file and a review prompt for a second Claude Code agent. They work in this repo, and they work in your own project with a different stack: swap the file paths and framework names, and keep the Firma.dev parts.

## What is in here

| File | What it is |
| --- | --- |
| `CLAUDE.md` | Firma.dev rules for any project. Copy it into your repo root, or merge it into your own `CLAUDE.md`. |
| `00-mcp-servers.md` | Connect Claude Code to the Firma.dev Docs and API MCP servers. Do this first. |
| `01-setup.md` to `07-go-live.md` | One prompt per part, with what to check when Claude Code is done. |
| `checker.md` | A read-only review prompt for a second Claude Code agent. Run it after each part. |
| `firma-prompt-pack.md` | Everything above in one file. |

## How to use it

1. Connect the MCP servers (`00-mcp-servers.md`) and add `CLAUDE.md` to your project.
2. Use your Firma.dev test key while you build. Test mode uses no credits and watermarks every document, but it still emails real recipients.
3. Run the prompts in order. Each one builds on the last, and you can also take only the part you need.
4. After each part, run the checks listed under the prompt, then run `checker.md` in a fresh Claude Code session.

Most prompts send Claude Code to the Firma.dev docs or a named guide first, so it looks up endpoints and paramters before it writes code.

The full guides: https://firma.dev/insights/build-your-own-e-signature-app

Get started with Firma.dev for free, no credit card required: https://app.firma.dev
