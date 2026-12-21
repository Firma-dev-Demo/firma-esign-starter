# 00: Connect Claude Code to Firma.dev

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
