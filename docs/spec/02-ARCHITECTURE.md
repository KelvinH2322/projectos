# 02 — System Architecture

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          USERS (Founders)                           │
│              Browser (Phase 1) | Tauri Desktop (Phase 4)            │
└────────────────────────────┬────────────────────────────────────────┘
                             │ HTTPS + SSE
                             │
┌────────────────────────────▼────────────────────────────────────────┐
│                     EDGE / REVERSE PROXY                            │
│                  Caddy (auto-HTTPS) or Nginx                        │
└────────────────────────────┬────────────────────────────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────────────┐
│                      NEXT.JS 15 APPLICATION                         │
│                                                                     │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐ │
│  │ React Server     │  │ tRPC API Routes  │  │ Auth Routes      │ │
│  │ Components       │  │ (queries/mutate) │  │ (NextAuth v5)    │ │
│  └──────────────────┘  └────────┬─────────┘  └──────────────────┘ │
│                                  │                                  │
│  ┌──────────────────┐  ┌────────▼─────────┐  ┌──────────────────┐ │
│  │ Client React     │  │ SSE Endpoints    │  │ Webhook Receiver │ │
│  │ (Tremor charts)  │  │ (real-time push) │  │ (git, payments)  │ │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘ │
└────────────────────────────┬────────────────────────────────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
┌───────▼──────┐    ┌────────▼─────────┐  ┌───────▼─────────┐
│ PostgreSQL 16│    │      Redis 7     │  │  Anthropic API  │
│  Drizzle ORM │    │ Pub/Sub + Cache  │  │  (Claude calls) │
│              │    │ + Job queue      │  │                 │
└──────────────┘    └──────────────────┘  └─────────────────┘
        │
        │ (read+write)
┌───────▼─────────────────────────────────────────────────────────────┐
│                    NODE.JS WORKER PROCESSES                         │
│                                                                     │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐ │
│  │ File Watcher     │  │ Agent Runner     │  │ Report Generator │ │
│  │ (chokidar)       │  │ (Anthropic SDK)  │  │ (cron-scheduled) │ │
│  └────────┬─────────┘  └──────────────────┘  └──────────────────┘ │
└───────────┼─────────────────────────────────────────────────────────┘
            │
            │ watches
┌───────────▼─────────────────────────────────────────────────────────┐
│                  USER'S PROJECT FOLDERS                              │
│  ~/viplc/           ~/smartfarm/         ~/evcharger/                │
│  ├── docs/          ├── docs/            ├── docs/                   │
│  ├── CLAUDE.md      ├── CLAUDE.md        ├── CLAUDE.md               │
│  └── ...            └── ...              └── ...                     │
└──────────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

### Frontend Layer (Browser/Tauri)

**React Server Components (RSC)**
- Initial page render with data fetched server-side
- SEO + fast first paint
- Used for: Dashboard, Document viewer, ADR list (data-heavy reads)

**Client Components**
- Interactive: Chat input, Kanban drag/drop, Charts hover
- Real-time subscriptions via SSE
- Optimistic updates via TanStack Query

**State Management**
- TanStack Query: server state (channels, messages, decisions)
- Zustand: UI state (sidebar collapsed, current channel, drafts)
- React Hook Form + Zod: forms

### API Layer (Next.js App Router)

**tRPC Routers** (type-safe RPC over HTTP)
- `projectsRouter` — CRUD projects, templates
- `channelsRouter` — CRUD channels
- `messagesRouter` — CRUD messages, threads
- `documentsRouter` — sync from FS, full-text search
- `decisionsRouter` — ADRs, approvals
- `sprintsRouter` — sprints, stories, RICE
- `risksRouter` — risk register
- `metricsRouter` — KPI time series
- `agentsRouter` — invoke agents
- `councilRouter` — multi-agent sessions
- `reportsRouter` — generate reports
- `searchRouter` — global search

**SSE Endpoints** (Server-Sent Events for real-time)
- `/api/sse/channel/[id]` — new messages in channel
- `/api/sse/project/[id]/activity` — activity feed
- `/api/sse/council/[id]` — live council session

**Auth Routes** (NextAuth v5)
- `/api/auth/[...nextauth]` — login, callback, session
- Strategy: Credentials (initial), OAuth GitHub/Google (later)

### Data Layer

**PostgreSQL 16**
- All structured data (see 04-DATABASE-SCHEMA.md)
- Full-text search via `tsvector` + GIN indexes
- JSON columns for flexible metadata
- Time-series for KPI metrics (with `pg_partman` partitioning)

**Redis 7**
- Pub/Sub backplane for SSE (multi-instance scaling)
- Cache for: agent prompts, search results
- Job queue (BullMQ) for: background reports, file sync events
- Rate limiting

### Worker Processes

**File Watcher (`chokidar`)**
- Watches `~/viplc/`, `~/smartfarm/`, etc.
- On change: parse markdown frontmatter, update DB
- On delete: soft-delete in DB
- Throttle to avoid storm during bulk git operations

**Agent Runner**
- Long-running Node process
- Listens to Redis queue for agent invocation requests
- Calls Anthropic API with proper prompt caching
- Streams response tokens back via SSE
- Updates `agent_invocations` table for audit

**Report Generator**
- Cron-scheduled (e.g., daily standup at 9am)
- Weekly KPI dashboard email
- Monthly investor update draft
- Outputs to documents + email (later phase)

### External Services

**Anthropic API**
- All 5 Executive Agents (CTO/CPO/CQO/CFO/PMO) use Claude
- Prompt caching: skill files cached for 5 minutes
- Tool use: file read, web search via MCP

**Optional: Sentry**
- Error tracking
- Performance monitoring

## Data Flow Examples

### Flow 1: User sends message in #tech-architecture

```
1. User types in MessageInput component
2. Optimistic update: message appears immediately (gray)
3. tRPC mutation: messages.create({channelId, content})
4. Backend:
   - INSERT into messages table
   - UPDATE messages_fts (trigger)
   - PUBLISH to Redis: channel:{id}:message
5. All SSE subscribers receive new message
6. UI updates message from gray → black
7. If @mention detected:
   - INSERT into mentions table
   - PUBLISH notification to mentioned agent's queue
   - Agent Runner picks up, calls Anthropic
   - Streams response back as new message
```

### Flow 2: User edits CLAUDE.md in Claude Code

```
1. Claude Code writes to ~/viplc/CLAUDE.md
2. chokidar detects change (~100ms debounce)
3. Worker reads file:
   - Parse frontmatter
   - Compute git SHA
   - Compare with DB row
4. If changed:
   - UPDATE documents row
   - UPDATE documents_fts (trigger)
   - PUBLISH to Redis: project:{id}:document_changed
5. UI: Document Center sidebar shows "Updated" badge
6. If document is a #pinned doc, post to #general:
   "📄 CLAUDE.md was updated by Claude Code"
```

### Flow 3: Council Session — Sprint Review

```
1. Founder clicks "Sprint Review" button
2. UI opens new modal: Council Session
3. tRPC mutation: council.createSession({type: 'sprint_review', sprintId})
4. Backend creates session row, starts orchestration:
   - INSERT council_sessions (status: 'running')
   - Queue agents in order: CTO, CQO, CFO, PMO, CPO
5. For each agent (sequentially):
   - Build context: sprint data, completed stories, latency baseline
   - Call Anthropic with agent's SKILL.md as system prompt
   - Stream response → INSERT messages (session_id linked)
   - SSE pushes to UI live
6. After all agents respond:
   - PMO synthesizes: SPI/CPI calculation
   - CQO: pass/fail quality gates
   - Generate sprint-review.md → write to filesystem
   - File watcher picks up → adds to Document Center
7. UPDATE council_sessions (status: 'completed')
8. UI shows final transcript + generated report
```

## Scaling Strategy

### Phase 1 (1 user, single server)
```
Docker Compose on home server / VPS:
  - nextjs: 1 container (2GB RAM)
  - postgres: 1 container (4GB RAM)
  - redis: 1 container (256MB RAM)
  - worker: 1 container (2GB RAM)
Total: 1 VPS @ $20-40/month (e.g., Hetzner CX31)
```

### Phase 2 (small team, 2-10 users)
```
Same Docker Compose, scale Postgres:
  - postgres: 8GB RAM, SSD storage
  - Add: PgBouncer for connection pooling
  - Add: backups via pg_dump cron
Total: 1 VPS @ $40-80/month
```

### Phase 3 (community, 1000+ self-hosters)
```
Each self-hoster runs their own.
Provider offers hosted SaaS:
  - Kubernetes cluster
  - Horizontal pod autoscaler
  - Managed Postgres (RDS / DigitalOcean)
  - CDN for static assets
```

## Security Boundaries

```
┌─────────────────────────────────────────────┐
│ TRUST BOUNDARY 1: Browser ↔ Server          │
│ - HTTPS mandatory (Caddy auto-cert)         │
│ - Session cookies httpOnly + sameSite       │
│ - CSP headers prevent XSS                   │
└─────────────────────────────────────────────┘
              ↓
┌─────────────────────────────────────────────┐
│ TRUST BOUNDARY 2: Server ↔ Filesystem       │
│ - Project folders allowlist (no /etc, /var) │
│ - File path validation (no ../ escapes)     │
│ - Read-only mode by default                 │
└─────────────────────────────────────────────┘
              ↓
┌─────────────────────────────────────────────┐
│ TRUST BOUNDARY 3: Server ↔ Anthropic API    │
│ - API key in env var, never to client       │
│ - Token usage tracked per user              │
│ - Rate limit per agent invocation           │
└─────────────────────────────────────────────┘
```

## Performance Targets

| Operation | Target | Acceptable |
|-----------|--------|-----------|
| Page load (first paint) | < 1s | < 2s |
| Message send → appear | < 100ms | < 200ms |
| Search (10K messages) | < 50ms | < 200ms |
| Agent response (start) | < 1s | < 3s |
| Agent response (complete) | < 10s | < 30s |
| File sync detect → DB | < 500ms | < 2s |
| Council session full | < 60s | < 180s |
| KPI dashboard render | < 200ms | < 500ms |

## Tech Debt to Manage Proactively

1. **SSE vs WebSocket** — SSE simpler but unidirectional. Migrate when team mode needed.
2. **Postgres FTS vs Meilisearch** — Postgres FTS good to 100K docs. Add Meilisearch at scale.
3. **In-process worker vs separate** — Start in-process, separate when CPU-bound.
4. **Local file sync vs cloud storage** — Local works for self-host. Add S3 sync for hosted SaaS.
5. **Single-tenant vs multi-tenant** — Self-host = single-tenant. Hosted = multi-tenant with row-level security.

## Next Document

→ [03-TECH-STACK.md](./03-TECH-STACK.md) for detailed tech choices with version pins.
