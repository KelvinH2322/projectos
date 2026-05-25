# Recipe: Claude Code

Connect Claude Code CLI to ProjectOS via HTTP transport.

## Setup

```bash
# Add ProjectOS as an MCP server
claude mcp add projectos \
  --url https://your-projectos.com/mcp \
  --header "Authorization: Bearer projectos_pat_YOUR_KEY_HERE"
```

For local development:

```bash
claude mcp add projectos-local \
  --url http://localhost:3000/mcp \
  --header "Authorization: Bearer projectos_pat_YOUR_KEY_HERE"
```

## Verify

```bash
# List connected servers
claude mcp list

# Test in conversation
claude "What tools does the projectos server provide?"
```

## Remove

```bash
claude mcp remove projectos
```
