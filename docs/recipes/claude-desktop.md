# Recipe: Claude Desktop

Connect Claude Desktop to ProjectOS via stdio transport.

## Setup

1. Get your API key from ProjectOS: **Settings > Agents > Add Agent**

2. Edit Claude Desktop config:
   - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`

3. Add the ProjectOS server:

```json
{
  "mcpServers": {
    "projectos": {
      "command": "npx",
      "args": ["tsx", "src/server/mcp/stdio.ts"],
      "env": {
        "PROJECTOS_API_KEY": "projectos_pat_YOUR_KEY_HERE",
        "PROJECTOS_PROJECT_ID": "YOUR_PROJECT_UUID"
      }
    }
  }
}
```

For remote ProjectOS (HTTP transport):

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

4. Restart Claude Desktop

## Verify

In Claude Desktop, try: "Show me the current project state"

Claude should call `projectos://projects/state` resource automatically.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Connection icon red | Check API key is correct |
| "Method not found" | Update `@modelcontextprotocol/sdk` |
| Empty responses | Verify project ID exists |
