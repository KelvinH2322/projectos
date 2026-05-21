# 08 — Auth & MCP Client Integration

## Two Auth Flows

ProjectOS authenticates two distinct kinds of actors:

| Actor | Auth method | Where used |
|---|---|---|
| **Humans** | NextAuth (session cookie) | Web UI |
| **Agents** | API key (Bearer token) or OAuth 2.1 | MCP server |

---

## 1. Human Authentication (NextAuth v5)

### V1: Credentials provider (email + password)

```typescript
// src/lib/auth/config.ts
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { DrizzleAdapter } from '@auth/drizzle-adapter';

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: DrizzleAdapter(db) as any,
  session: { strategy: 'jwt', maxAge: 30*24*60*60 },
  providers: [
    Credentials({
      async authorize(creds) {
        const user = await db.query.users.findFirst({
          where: eq(users.email, creds.email)
        });
        if (!user || !bcrypt.compareSync(creds.password, user.passwordHash)) return null;
        return { id: user.id, email: user.email, name: user.name };
      }
    })
  ],
  pages: { signIn: '/login' },
});
```

### V2: OAuth providers
- GitHub OAuth (most engineers have it)
- Google OAuth (most everyone)
- Magic link (passwordless email)

### V1 Constraints
- Email verification: not in V1 (V2 before public release)
- Password reset: stub in V1 (admin can reset via DB), full flow in V2
- 2FA: not in V1 (V2 mandatory for shared instances)

### Setting RLS context

Every request from Web UI flows through middleware that sets Postgres context:

```typescript
// src/middleware.ts
import { auth } from '@/lib/auth/config';
import { NextResponse } from 'next/server';

export default auth((req) => {
  if (!req.auth?.user) {
    return NextResponse.redirect(new URL('/login', req.url));
  }
  // user.id will be set on every DB query via dbForUser() helper
  return NextResponse.next();
});
```

```typescript
// In server actions / RSC
import { auth } from '@/lib/auth/config';
import { dbForUser } from '@/lib/db/scoped';

export async function getMyProjects() {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Unauthorized');

  return await dbForUser(session.user.id, async (tx) => {
    return tx.query.projects.findMany();  // RLS filters
  });
}
```

---

## 2. Agent Authentication (MCP)

### V1: API key (Bearer token)

Each agent participant has an API key. Stored in DB as `participants.apiKeyHash` (bcrypt of full key) + `apiKeyPrefix` (first 8 chars for display).

API key format: `projectos_pat_<32-char-random>`

#### Generating an API key

When admin adds an agent (via Web UI Settings → Agents → Add Agent):

```typescript
// src/server/actions/agents.ts
import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { participants } from '@/lib/db/schema';

export async function createAgent({ projectId, slug, displayName, vendor, roles }) {
  // Generate API key
  const rawKey = `projectos_pat_${randomBytes(24).toString('hex')}`;
  const hash = await bcrypt.hash(rawKey, 12);
  const prefix = rawKey.substring(0, 18);  // "projectos_pat_abc"

  // Create participant
  const [participant] = await db.insert(participants).values({
    workspaceId: ...,
    type: 'agent',
    agentName: displayName,
    agentVendor: vendor,
    apiKeyHash: hash,
    apiKeyPrefix: prefix,
    displayName,
    metadata: { roles, projectId },
  }).returning();

  // Show rawKey ONCE in UI, never again
  return { participant, apiKey: rawKey };
}
```

#### Verifying an API key (MCP server side)

```typescript
// src/server/mcp/auth.ts
export async function authenticateRequest(req: Request): Promise<Participant | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const apiKey = authHeader.substring(7);
  if (!apiKey.startsWith('projectos_pat_')) return null;

  const prefix = apiKey.substring(0, 18);

  // Find by prefix (fast)
  const candidates = await db.query.participants.findMany({
    where: and(
      eq(participants.apiKeyPrefix, prefix),
      eq(participants.type, 'agent'),
      eq(participants.active, true),
    ),
  });

  // Verify hash
  for (const p of candidates) {
    if (await bcrypt.compare(apiKey, p.apiKeyHash!)) {
      // Update last seen
      await db.update(participants)
        .set({ lastSeenAt: new Date() })
        .where(eq(participants.id, p.id));
      return p;
    }
  }

  return null;
}
```

### Setting RLS context for agents

```typescript
// When MCP request comes in:
const participant = await authenticateRequest(req);
if (!participant) return error401();

return await dbForAgent(participant.id, async (tx) => {
  // All queries within scoped to projects this agent is member of
  return handleMcpRequest(req, participant);
});
```

### V2: OAuth 2.1 (Dynamic Client Registration)

Per MCP spec, agents can dynamically register:

```
1. Agent: GET /.well-known/oauth-protected-resource → discover authorization endpoint
2. Agent: POST /oauth/register (DCR) → receives client_id + client_secret
3. Agent: redirect user to /oauth/authorize → user consents to scopes
4. Agent: receives authorization_code, exchanges for access_token
5. Token contains: { sub: participant_id, scopes: ['project:X', 'role:pmo_advisor'] }
```

For V1, skip this. API keys are simpler and sufficient.

---

## 3. Rate Limiting

| Subject | Limit | Why |
|---|---|---|
| Login attempts per IP | 5 / 5min | brute force |
| API requests per agent | 200 / min | abuse protection |
| `propose_decision` | 10 / hour / agent | spam prevention |
| `post_advice` | 60 / hour / agent | noise control |
| `write_document` | 30 / hour / agent | edit war prevention |

Implementation: Redis sliding window (using `@upstash/ratelimit` or custom).

---

## 4. Audit Trail

Every MCP tool call → `audit_log` table:

```typescript
async function withAudit(fn: ToolHandler): ToolHandler {
  return async (params, ctx) => {
    const start = Date.now();
    let result, error;
    try {
      result = await fn(params, ctx);
      return result;
    } catch (e) {
      error = e;
      throw e;
    } finally {
      await db.insert(auditLog).values({
        projectId: params.project_id,
        participantId: ctx.participant.id,
        participantType: 'agent',
        role: ctx.role,
        toolName: fn.name,
        inputSummary: redactSensitive(params),
        outputSuccess: !error,
        outputError: error?.message,
        latencyMs: Date.now() - start,
      });
    }
  };
}
```

Audit retention: 90 days hot, 1 year cold (V2). Admin-only access.

---

## 5. MCP Client Integration Recipes

### Recipe A: Claude Desktop (most common)

1. **Get API key from ProjectOS Web UI** (Settings → Agents → Add Agent → Save → Copy key)

2. **Edit Claude Desktop config**:
   - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`

3. **Paste config snippet** generated by ProjectOS UI:

   **For local ProjectOS (stdio)**:
   ```json
   {
     "mcpServers": {
       "projectos-viplc": {
         "command": "npx",
         "args": ["@projectos/mcp-client", "stdio"],
         "env": {
           "PROJECTOS_API_KEY": "projectos_pat_abc...",
           "PROJECTOS_PROJECT_ID": "uuid-here"
         }
       }
     }
   }
   ```

   **For remote ProjectOS (HTTP)**:
   ```json
   {
     "mcpServers": {
       "projectos-viplc": {
         "command": "npx",
         "args": ["@projectos/mcp-client", "http", "https://your-projectos.com/mcp"],
         "env": {
           "PROJECTOS_API_KEY": "projectos_pat_abc...",
           "PROJECTOS_PROJECT_ID": "uuid-here"
         }
       }
     }
   }
   ```

4. **Restart Claude Desktop**

5. **Verify**: In Claude Desktop, the connection icon shows server connected.
   Try: "Show me the current state of the project" — Claude calls
   `projectos://projects/X/state` automatically.

### Recipe B: Cursor / Windsurf

Cursor has MCP support since v0.45+. Config file:
`~/.cursor/mcp_settings.json` (or similar — check Cursor docs)

```json
{
  "mcpServers": {
    "projectos": {
      "url": "https://your-projectos.com/mcp",
      "headers": {
        "Authorization": "Bearer projectos_pat_abc..."
      }
    }
  }
}
```

### Recipe C: Claude Code

Claude Code uses MCP via plugin marketplace. Install:

```bash
claude mcp add projectos \
  --url https://your-projectos.com/mcp \
  --header "Authorization: Bearer projectos_pat_abc..."
```

Verify:
```bash
claude mcp list
```

### Recipe D: Custom Python script (e.g., n8n, automation)

```python
# pip install mcp
from mcp.client.streamable_http import streamablehttp_client
from mcp.client.session import ClientSession

async def main():
    async with streamablehttp_client(
        "https://your-projectos.com/mcp",
        headers={"Authorization": "Bearer projectos_pat_abc..."},
    ) as (read, write, _):
        async with ClientSession(read, write) as session:
            await session.initialize()

            # List available resources
            resources = await session.list_resources()
            print(resources)

            # Read project state
            state = await session.read_resource(
                "projectos://projects/uuid-here/state"
            )
            print(state)

            # Call a tool
            result = await session.call_tool(
                "post_message",
                arguments={
                    "project_id": "uuid-here",
                    "channel": "pmo",
                    "content": "Hello from Python automation",
                }
            )
            print(result)
```

### Recipe E: ChatGPT (via bridge — V2 stretch)

ChatGPT doesn't natively support MCP yet. Bridge options:
- Custom GPT Action (REST wrapper over MCP tools)
- ChatGPT Desktop app — if/when they add MCP

Skip in V1. Document for V2.

---

## 6. Multi-Project Auth

A user/agent can be a member of multiple projects. RLS scopes by `project_id` automatically.

Single API key can access multiple projects if participant is member:
```typescript
// participants.metadata.projects = ['uuid-1', 'uuid-2']
// OR project_members table has rows for each
```

For simplicity V1: **one API key per (agent, project)** combination. If agent works on 3 projects, admin creates 3 entries → 3 API keys.

V2: Single API key, scoped via project_id in MCP request URL or session.

---

## 7. Security Checklist (V1)

- [x] HTTPS enforced (Caddy / reverse proxy)
- [x] Sessions: httpOnly + Secure + SameSite=Lax cookies
- [x] CSRF protection via NextAuth tokens
- [x] API keys: bcrypt hashed, never stored plaintext
- [x] API key shown only ONCE on creation
- [x] Rotate API key UI (revokes old, issues new)
- [x] RLS enforced via `dbForUser` / `dbForAgent` helpers
- [x] Integration test: queries without context return 0 rows
- [x] Rate limiting on auth + MCP endpoints
- [x] Audit log on every tool call
- [x] Secret scrubbing before MCP returns content to agent
- [ ] Email verification (V2)
- [ ] Password reset flow (V2)
- [ ] 2FA (V2)
- [ ] OAuth 2.1 DCR (V2)
- [ ] Per-doc encryption (V3 for compliance customers)

---

## 8. Secret Management

```bash
# .env.local (NEVER committed)
DATABASE_URL=postgresql://...
NEXTAUTH_SECRET=<openssl rand -base64 32>
ENCRYPTION_KEY=<openssl rand -hex 32>      # for sensitive DB fields if any
ANTHROPIC_API_KEY=                          # NOT used in ProjectOS V2!
                                            # Only here if you run a built-in
                                            # PMO Advisor agent — V1 doesn't.
GITHUB_CLIENT_ID=                           # V2 OAuth
GITHUB_CLIENT_SECRET=
```

**Note**: V2 architecture (MCP-native) doesn't use Anthropic API key at all.
Users bring their own Claude Desktop subscription.

---

## 9. Deployment Auth Considerations

### Local single-user mode
```bash
NEXTAUTH_URL=http://localhost:3000
# Use Credentials provider, only your account
# No public exposure → no need for HTTPS
```

### Self-hosted multi-user
```bash
NEXTAUTH_URL=https://projectos.yourdomain.com
# Behind reverse proxy with TLS
# Set up email for password reset later
```

### Hosted SaaS (V3)
- Multi-tenant via row-level security
- Each workspace = isolated tenant
- Stripe webhooks for billing
- SOC 2 prep (V4)

---

## 10. Common Auth Failures + Resolutions

| Symptom | Cause | Fix |
|---|---|---|
| MCP client gets 401 | API key revoked | Issue new key in Settings |
| All MCP queries return empty | API key valid but not member of project | Re-check project_members |
| Session expires immediately | NEXTAUTH_SECRET changed | All sessions invalidated, re-login |
| RLS returns 0 rows when expected | `dbForUser` not used in that query | Wrap in helper, add eslint rule |
| Agent appears offline | Not sending heartbeat | MCP client should set `Mcp-Session-Id` and ping `/mcp/ping` every 30s |

---

## 11. Permissions Quick Reference

When an MCP tool is called, server checks:

```typescript
function checkPermission(participant: Participant, action: string, resource: string): boolean {
  // 1. Resolve participant's roles for current project
  const roles = getRolesForParticipantInProject(participant.id, projectId);

  // 2. Get permissions from all roles (UNION)
  const permissions = roles.flatMap(r => r.permissions);

  // 3. Apply HARD-DENY for humans-only actions
  const hardDeny = ['decisions:approve', 'members:write', 'roles:write', 'manifest:write', 'audit:read'];
  if (participant.type === 'agent' && hardDeny.includes(`${resource}:${action}`)) {
    return false;
  }

  // 4. Check if permission granted
  return permissions.includes(`${resource}:${action}`)
      || permissions.includes(`${resource}:*`)
      || permissions.includes('*:*');  // admin
}
```

If check fails → MCP returns error code `-32001` Permission Denied with details (which role, which permission, which would be needed). Agent can introspect and adapt.
