# Recipe: Generic HTTP Client

Connect any HTTP client to the ProjectOS MCP endpoint.

## Endpoint

```
POST https://your-projectos.com/mcp
```

## Authentication

Include a Bearer token in the Authorization header:

```
Authorization: Bearer projectos_pat_YOUR_KEY_HERE
```

Or an OAuth access token:

```
Authorization: Bearer pos_at_YOUR_ACCESS_TOKEN
```

## Protocol

ProjectOS implements the MCP Streamable HTTP transport (spec version 2025-06-18).

### Initialize

```bash
curl -X POST http://localhost:3000/mcp \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-06-18",
      "capabilities": {},
      "clientInfo": { "name": "my-client", "version": "1.0" }
    }
  }'
```

Response includes `Mcp-Session-Id` header. Include it in subsequent requests.

### List Tools

```bash
curl -X POST http://localhost:3000/mcp \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Mcp-Session-Id: SESSION_ID" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
```

### Call a Tool

```bash
curl -X POST http://localhost:3000/mcp \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Mcp-Session-Id: SESSION_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 3,
    "method": "tools/call",
    "params": {
      "name": "post_message",
      "arguments": {
        "project_id": "YOUR_PROJECT_UUID",
        "channel": "general",
        "content": "Hello from HTTP!"
      }
    }
  }'
```

### Close Session

```bash
curl -X DELETE http://localhost:3000/mcp \
  -H "Mcp-Session-Id: SESSION_ID"
```

## Error Codes

| Code | Meaning |
|------|---------|
| -32001 | Permission denied |
| -32002 | Rule violation |
| -32003 | Validation error |
| -32004 | Resource not found |
| -32005 | Rate limit exceeded |
