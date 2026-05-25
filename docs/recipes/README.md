# MCP Client Integration Recipes

Connect any MCP-compatible client to ProjectOS. Each recipe shows how to
configure the client, authenticate, and verify the connection.

## Prerequisites

1. ProjectOS running (local or remote)
2. An API key from **Settings > Agents > Add Agent > Copy key**
3. Or an OAuth access token from the `/oauth/authorize` flow

## Available Recipes

| Client | Transport | Auth | Recipe |
|--------|-----------|------|--------|
| [Claude Desktop](./claude-desktop.md) | stdio | API key | Recommended for local |
| [Claude Code](./claude-code.md) | HTTP | API key | CLI integration |
| [Cursor](./cursor.md) | HTTP | API key | IDE integration |
| [Python SDK](./python-sdk.md) | HTTP | API key or OAuth | Automation scripts |
| [Generic HTTP](./generic-http.md) | HTTP | API key or OAuth | Any HTTP client |

## Quick Start (Generic)

```bash
# 1. Discover auth server
curl https://your-projectos.com/.well-known/oauth-protected-resource

# 2. Test connection (replace YOUR_API_KEY)
curl -X POST https://your-projectos.com/mcp \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}'
```
