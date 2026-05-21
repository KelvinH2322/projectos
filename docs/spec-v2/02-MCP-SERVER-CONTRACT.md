# 02 — MCP Server Contract

ProjectOS implements a Model Context Protocol (MCP) server. Any MCP-compatible
client (Claude Desktop, Cursor, Windsurf, MCP Inspector, custom Python/TS scripts)
can connect, assume a role, and participate in projects.

**MCP version target:** 2025-06-18 (Streamable HTTP) and stdio fallback.
**Reference:** https://modelcontextprotocol.io/specification

---

## 1. Server Identity

```json
{
  "name": "projectos",
  "version": "0.1.0",
  "capabilities": {
    "resources": { "subscribe": true, "listChanged": true },
    "tools": { "listChanged": true },
    "prompts": { "listChanged": true },
    "logging": {}
  }
}
```

---

## 2. Transport

Three transports supported, hardware dictates which:

| Transport | Use case | Endpoint |
|---|---|---|
| **stdio** | Local agent (Claude Desktop, CLI) | spawn `npx projectos-mcp` |
| **Streamable HTTP** | Remote agent over HTTPS | `POST/GET /mcp` with `Mcp-Session-Id` |
| **SSE** (legacy) | Backward compat with older clients | `GET /mcp/sse` |

Stdio is the simplest for V1. HTTP is required for remote multi-tenant.

---

## 3. Authentication

### Phase 1 (V1): API Key per participant

Each agent participant is issued an API key when added to a project.

```http
GET /mcp HTTP/1.1
Authorization: Bearer projectos_pat_a1b2c3d4...
Mcp-Session-Id: <uuid>
```

The server resolves the API key → participant identity → role → permissions.

### Phase 2 (V2): OAuth 2.1 Dynamic Client Registration

For agents that join workspaces dynamically (per MCP spec authorization).

```
Auth flow:
1. MCP client discovers metadata at /.well-known/oauth-protected-resource
2. Client registers dynamically: POST /oauth/register
3. Client gets authorization_code, exchanges for access_token
4. Token contains scopes = project_id + role
```

---

## 4. Resources (read-only data exposed to agents)

URI scheme: `projectos://...`

### 4.1 Project resources

| URI | Returns | MIME |
|---|---|---|
| `projectos://projects` | List of projects this participant has access to | `application/json` |
| `projectos://projects/{id}` | Project metadata | `application/json` |
| `projectos://projects/{id}/manifest` | manifest.yaml content | `text/yaml` |
| `projectos://projects/{id}/state` | Current phase, KPIs, member counts | `application/json` |
| `projectos://projects/{id}/violations` | Active rule violations | `application/json` |
| `projectos://projects/{id}/phases` | Phase definitions + status | `application/json` |

### 4.2 Conversation resources

| URI | Returns |
|---|---|
| `projectos://projects/{id}/channels` | List of channels |
| `projectos://projects/{id}/channels/{name}/messages?since={ts}&limit=N` | Messages |
| `projectos://projects/{id}/threads/{message_id}` | Thread replies |
| `projectos://projects/{id}/mentions?for={participant_id}&unread=true` | Unread mentions |

### 4.3 Task & decision resources

| URI | Returns |
|---|---|
| `projectos://projects/{id}/tasks?status={s}&assignee={p}` | Filtered tasks |
| `projectos://projects/{id}/decisions?status={s}` | ADRs |
| `projectos://projects/{id}/decisions/{adr_number}` | Full ADR detail |

### 4.4 Documents (read markdown directly)

| URI | Returns | MIME |
|---|---|---|
| `projectos://projects/{id}/docs` | File tree | `application/json` |
| `projectos://projects/{id}/docs/{path}` | File content | `text/markdown` or actual |

### 4.5 Events & telemetry

| URI | Returns |
|---|---|
| `projectos://projects/{id}/events?since={ts}&type={type}&limit=N` | Filtered event log |
| `projectos://projects/{id}/kpis?metric={name}&from={ts}` | KPI time-series |

### Resource subscription

Clients can subscribe to URI patterns for change notifications:

```json
{
  "method": "resources/subscribe",
  "params": { "uri": "projectos://projects/X/violations" }
}
```

When a new violation appears, server sends `notifications/resources/updated`.

---

## 5. Tools (callable actions, audited)

Tool availability = role-determined. Server returns only tools allowed for the
authenticated participant's role(s).

### 5.1 Messaging tools

```typescript
post_message: {
  description: "Post a message in a channel (replaces 'send message')",
  inputSchema: {
    project_id: string (uuid),
    channel: string (name like 'general' or 'pmo-advisor-feed'),
    content: string (markdown),
    refs?: {
      task_ids?: string[],
      decision_ids?: string[],
      violation_ids?: string[],
    },
    mentions?: string[]  // participant slugs/ids
  },
  output: { message_id: string, created_at: string }
}

reply_in_thread: {
  description: "Reply to a specific message's thread",
  inputSchema: {
    parent_message_id: string (uuid),
    content: string,
    refs?: ...
  },
  output: { message_id: string }
}
```

### 5.2 Task tools

```typescript
create_task: {
  description: "Create a new task in a project",
  inputSchema: {
    project_id: string,
    title: string,
    description?: string,
    phase_id?: string,
    is_deliverable?: boolean,
    assignee_participant_id?: string,
  },
  output: { task_id: string }
}

start_task: { input: { task_id }, output: { ok: true } }
complete_task: { input: { task_id, deliverable_refs?: string[] }, output: { ok: true } }
update_task: { input: { task_id, ...patch }, output: { ok: true } }
```

### 5.3 Decision tools

```typescript
propose_decision: {
  description: "Propose a new ADR for human approval",
  inputSchema: {
    project_id: string,
    title: string,
    context: string,
    decision: string,
    alternatives: { option: string, pros: string[], cons: string[] }[],
    consequences: { positive: string[], negative: string[], risks: string[] },
    suggested_approvers?: string[]
  },
  output: { decision_id, adr_number }
}

// Decisions are NEVER auto-approved by agents. Humans approve via Web UI.
// Agents can VOTE if their role permits:
vote_on_decision: { input: { decision_id, vote: 'approve'|'reject'|'abstain', comment? } }
```

### 5.4 KPI / Measurement tools

```typescript
record_measurement: {
  description: "Record a numeric measurement (KPI, lead measure, latency, etc.)",
  inputSchema: {
    project_id: string,
    metric_name: string,
    value: number,
    unit?: string,
    metadata?: object
  }
}
```

### 5.5 Governance tools

```typescript
acknowledge_violation: {
  description: "Snooze a rule violation with reason",
  inputSchema: {
    violation_id: string,
    reason: string,
    snooze_until?: string (ISO datetime, default +24h)
  }
}

request_phase_gate: {
  description: "Request transition from one phase to next. Engine validates deliverables.",
  inputSchema: {
    project_id: string,
    from_phase: string,
    to_phase: string,
    reasoning: string
  },
  output: {
    allowed: boolean,
    missing_deliverables?: string[],
    waiting_decisions?: string[]
  }
}
```

### 5.6 Document tools

```typescript
read_document: {
  // Same as resource read, but with diff context
  input: { project_id, path },
  output: { content, last_modified, git_sha }
}

propose_document_edit: {
  description: "Propose an edit to a document. Human approves via UI.",
  input: {
    project_id,
    path,
    new_content: string,
    rationale: string
  }
}

// Direct edit (no approval) only for roles with documents:write permission
write_document: { input: { project_id, path, content }, output: { git_sha } }
```

### 5.7 Advice / Advisory tools

```typescript
post_advice: {
  description: "Post structured advice on a violation",
  inputSchema: {
    project_id: string,
    violation_id: string,
    severity: 'info' | 'warning' | 'critical',
    root_cause: string,
    options: { option: string, pros: string[], cons: string[], effort: 'low'|'med'|'high' }[],
    recommended_option_index: number,
    rationale: string,
    references?: string[]  // PMBoK section, Lean principle, etc.
  }
}
```

---

## 6. Prompts (role templates)

Prompts in MCP are pre-defined message templates clients can invoke. ProjectOS
uses them to **define roles**.

### Listing prompts (= listing available roles)

```json
{
  "method": "prompts/list",
  "result": {
    "prompts": [
      { "name": "role_pmo_advisor", "description": "PMP/Lean Project Advisor" },
      { "name": "role_qa_reviewer", "description": "Quality Gate Reviewer" },
      { "name": "role_architect", "description": "System Architecture Advisor" },
      { "name": "role_code_reviewer", "description": "Code Review Specialist" },
      { "name": "role_scrum_master", "description": "Agile Cadence Facilitator" },
      { "name": "role_doc_curator", "description": "Documentation Curator" },
      // + custom roles defined in manifest.yaml of project
    ]
  }
}
```

### Getting a prompt = receiving role contract

```json
{
  "method": "prompts/get",
  "params": {
    "name": "role_pmo_advisor",
    "arguments": { "project_id": "uuid-xxx" }
  },
  "result": {
    "description": "PMO Advisor for project XXX",
    "messages": [
      {
        "role": "user",
        "content": {
          "type": "text",
          "text": "<full system prompt including role description, allowed tools, output format, references to current project state>"
        }
      }
    ]
  }
}
```

Agent loads this prompt → assumes role → starts using whitelisted tools.

---

## 7. Notifications (server → client)

When state changes, server pushes notifications to subscribed clients. **Notifications are idempotent + ordered + replayable** to handle network glitches and prevent duplicate reactions.

### 7.1 Notification envelope

Every notification carries metadata for safe consumption:

```typescript
interface NotificationEnvelope {
  jsonrpc: '2.0';
  method: 'notifications/resources/updated' | 'notifications/message' | ...;
  params: {
    // Standard payload
    uri?: string;
    level?: string;
    data?: any;

    // ProjectOS extensions
    _meta: {
      seq: number;              // monotonic per session, gaps OK after disconnect
      timestamp: string;         // server ISO 8601
      idempotency_key: string;   // unique per event — same event = same key
      project_id: string;
    };
  };
}
```

Clients SHOULD track `lastSeenSeq` per session. Same `idempotency_key` arriving twice = duplicate, skip.

### 7.2 Examples

```typescript
// New violation appeared
{
  "jsonrpc": "2.0",
  "method": "notifications/resources/updated",
  "params": {
    "uri": "projectos://projects/X/violations",
    "_meta": {
      "seq": 142,
      "timestamp": "2026-05-21T14:32:00.123Z",
      "idempotency_key": "violation:V-789-detected",
      "project_id": "uuid-X"
    }
  }
}

// New mention for this agent
{
  "jsonrpc": "2.0",
  "method": "notifications/resources/updated",
  "params": {
    "uri": "projectos://projects/X/mentions?for=AGENT_ID",
    "_meta": {
      "seq": 143,
      "timestamp": "2026-05-21T14:32:05.456Z",
      "idempotency_key": "mention:M-12345",
      "project_id": "uuid-X"
    }
  }
}

// Phase changed
{
  "jsonrpc": "2.0",
  "method": "notifications/message",
  "params": {
    "level": "info",
    "logger": "phase",
    "data": { "project_id": "X", "from": "design", "to": "implementation" },
    "_meta": {
      "seq": 144,
      "timestamp": "2026-05-21T14:33:00.000Z",
      "idempotency_key": "phase:transition:X:design->implementation:2026-05-21",
      "project_id": "uuid-X"
    }
  }
}
```

### 7.3 Idempotency on server side

Server uses Redis to dedupe within 60-second window:

```typescript
async function publishNotification(event: NotificationEvent) {
  // Check if this idempotency_key was published in last 60s
  const wasNew = await redis.set(
    `notif:${event.idempotency_key}`,
    '1',
    'EX', 60, 'NX'
  );
  if (!wasNew) return;  // Skip duplicate

  // Increment per-session sequence counter
  const seq = await redis.incr(`session:${sessionId}:seq`);

  await mcpServer.notify({
    ...event,
    _meta: { ...event._meta, seq }
  });
}
```

Examples of idempotency_key shape:
- `violation:V-789-detected` — same violation re-detected within 60s → no spam
- `mention:M-12345` — message inserted once → mention fires once
- `phase:transition:X:design->impl:2026-05-21` — same transition once per day max
- `task:T-456:completed:2026-05-21T14:30:00` — task complete event once per timestamp

### 7.4 Replay on reconnect

If client disconnects and reconnects, it asks for missed events:

```typescript
// Client → server (after reconnect)
{
  "jsonrpc": "2.0",
  "method": "notifications/replay",
  "params": {
    "session_id": "previous-session-uuid",
    "since_seq": 142
  }
}

// Server → client (replays from buffer)
// Server keeps last 1000 notifications per session in memory (Redis), TTL 1 hour
```

Server returns up to 1000 missed notifications. If gap larger → client should re-fetch full state from resources (e.g., `projectos://projects/X/violations`).

### 7.5 Subscription model

```typescript
// Client subscribes
{
  "method": "resources/subscribe",
  "params": { "uri": "projectos://projects/X/violations" }
}

// Server tracks: (session_id, uri) → push when updated
// Server uses Redis pub/sub as backplane (scale to multi-instance)
// Channel: "subscribers:projects:X:violations"
```

**Avoid notification loops**: If a tool call modifies a resource that triggers a notification that the same agent is subscribed to → server detects same session's tool call as cause and suppresses the loop-back notification.

```typescript
// Notification middleware
function shouldDeliver(notification, subscriber) {
  if (notification.causedBySessionId === subscriber.sessionId) {
    return false;  // own action, suppress
  }
  return true;
}
```

### 7.6 Performance

- 100 agents × avg 5 subscriptions each = 500 active subscriptions
- Engine cycle (5min) publishes ~10 notifications → 10 × 100 fan-out = 1000 messages = 3.3/sec
- Redis pub/sub: trivial load
- SSE/HTTP fan-out: handled by Next.js / connection pool
- No bottleneck expected up to 1000 agents

Agents subscribe at session start, react to notifications. SDK handles idempotency and replay automatically.

---

## 8. Error responses

Standard JSON-RPC 2.0 errors + ProjectOS-specific:

| Code | Meaning |
|---|---|
| -32600 | Invalid request |
| -32601 | Method not found |
| -32602 | Invalid params |
| -32603 | Internal error |
| **-32000** | Tool execution failed (generic) |
| **-32001** | Permission denied (role lacks tool access) |
| **-32002** | Rule violation (e.g., trying to start task while WIP limit reached) |
| **-32003** | Validation error (input doesn't match expected) |
| **-32004** | Resource not found |
| **-32005** | Rate limit exceeded |

Example:

```json
{
  "jsonrpc": "2.0",
  "id": 42,
  "error": {
    "code": -32001,
    "message": "Permission denied",
    "data": {
      "role": "qa_reviewer",
      "tool": "write_document",
      "required_permission": "documents:write",
      "current_permissions": ["documents:read", "tasks:read", "advice:write"]
    }
  }
}
```

---

## 9. Audit log

Every tool call is logged:

```typescript
{
  timestamp: ISO,
  participant_id: uuid,
  participant_type: 'human' | 'agent',
  role: string,
  tool: string,
  input: object (truncated, with sensitive fields redacted),
  output_success: boolean,
  output_error?: string,
  latency_ms: number,
  project_id: uuid
}
```

Stored in `audit_log` table, viewable in Settings → Audit (admin only).

---

## 10. Rate limits (V1 defaults)

| Action | Limit |
|---|---|
| Resource reads | 1000/min/participant |
| Tool calls (non-LLM) | 200/min/participant |
| `propose_decision` | 10/hour/participant |
| `post_advice` | 60/hour/participant |
| `write_document` | 30/hour/participant |

Returns `-32005` with `Retry-After` header.

---

## 11. Reference SDKs

Use official MCP SDKs to implement server:

| Language | SDK |
|---|---|
| TypeScript | `@modelcontextprotocol/sdk` |
| Python | `mcp` (pip) |

V1 implementation: TypeScript (matches Next.js stack).

```typescript
// src/server/mcp/server.ts
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

const server = new Server({
  name: 'projectos',
  version: '0.1.0',
}, {
  capabilities: {
    resources: { subscribe: true, listChanged: true },
    tools: { listChanged: true },
    prompts: { listChanged: true },
  },
});

// Register handlers
server.setRequestHandler(...);  // for each method

// Run with stdio
const transport = new StdioServerTransport();
await server.connect(transport);
```

For HTTP transport, embed in Next.js API route:

```typescript
// src/app/api/mcp/route.ts
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

export async function POST(req: NextRequest) {
  const transport = new StreamableHTTPServerTransport({ /* ... */ });
  const server = createServerForSession(/* extract from auth */);
  return transport.handleRequest(req);
}
```

---

## 12. Versioning

- MCP protocol version negotiated at handshake (use 2025-06-18).
- Server schema versioned at `/.well-known/mcp-info` (V2).
- Breaking changes to tool schemas = major bump. Old clients can use compat layer.
