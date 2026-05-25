# Recipe: Cursor IDE

Connect Cursor to ProjectOS via HTTP transport (Cursor v0.45+).

## Setup

1. Open Cursor Settings > MCP Servers (or edit `~/.cursor/mcp.json`)

2. Add ProjectOS:

```json
{
  "mcpServers": {
    "projectos": {
      "url": "https://your-projectos.com/mcp",
      "headers": {
        "Authorization": "Bearer projectos_pat_YOUR_KEY_HERE"
      }
    }
  }
}
```

3. Restart Cursor

## Verify

In Cursor chat, ask: "What project tasks are in progress?"

Cursor should invoke ProjectOS tools automatically.

## Notes

- Cursor MCP support requires v0.45 or later
- The QA Reviewer role works well for code-review-focused agents
- Set the agent's role to `code_reviewer` in ProjectOS settings
