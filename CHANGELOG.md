# Changelog

All notable changes to ProjectOS are documented here.

## [1.0.0] — 2026-05-26

### v1.0 Public Beta

20 sprints over 4 development phases. From zero to a fully functional
AI-native project management platform.

---

### Phase 1A — Engine + MCP Foundation (Sprints 1-3)

**Sprint 1: Schema + Manifest**
- PostgreSQL 16 schema (17 tables) with Drizzle ORM
- Row-level security (RLS) with `dbForUser` / `dbForAgent` helpers
- `manifest.yaml` Zod parser with custom role permission validation
- File watcher (chokidar) with stability threshold

**Sprint 2: Governance Engine**
- 5 governance rules: Phase Gate (PMP), WIP Limit (Lean), Decision Latency (Drucker), Output vs Activity (Drucker), Lead Measure Health (4DX)
- Engine runner with reconciler (new/existing/resolved violations)
- Notification publisher with idempotency keys

**Sprint 3: MCP Server + Auth**
- API key generation with bcrypt hashing
- 6 built-in roles with permission resolver
- 6 core MCP tools: post_message, create_task, complete_task, propose_decision, record_measurement, post_advice
- Tool registry + dispatcher with audit logging

### Phase 1B — Web UI (Sprints 4-6)

**Sprint 4: Conversation Hub**
- Channel-based messaging with @mention parsing
- Slash command parser (`/adr`, `/task`, `/violation`)
- Message composer + channel list components

**Sprint 5: Project Views**
- 6-tab project layout: Dashboard, Tasks (Kanban), Decisions, Knowledge, Timeline, KPIs
- KPI charts with Recharts
- Demo seed with ViPLC project data

**Sprint 6: Settings + Dogfood**
- Settings UI: Members, Agents (API key flow), Rules, Manifest editor, Audit log
- ViPLC migration script
- End of Phase 1: fully functional single-project MVP

### Phase 2 — Multi-project + Custom Roles (Sprints 7-10)

**Sprint 7: Multi-project**
- Workspace + multi-project model
- Project switcher, portfolio dashboard
- Drizzle ProjectStore adapter (15 methods)
- Resource utilization view

**Sprint 8: Custom Roles**
- Custom role resolver with `extends` chain
- Roles tab in settings UI
- MCP dispatcher integration for custom roles

**Sprint 9: Multi-user + Postgres**
- Lazy DB initialization (`hasDb()` / `getDb()`)
- Session helpers with dev-mode fallback
- Workspace member management
- Auth-gated routes with middleware

**Sprint 10: Polish**
- Global error boundary + not-found pages
- Loading skeletons for key routes
- Smart home redirect + onboarding flow
- Empty states across all views

### Phase 3 — Open Ecosystem (Sprints 11-15)

**Sprint 11: OAuth 2.1**
- Full OAuth 2.1 authorization server
- Dynamic Client Registration (DCR)
- PKCE (S256) + token rotation + revocation (RFC 7009)
- `.well-known` discovery endpoints

**Sprint 12: MCP Transport**
- Streamable HTTP transport via `WebStandardStreamableHTTPServerTransport`
- Dual auth: API key (`projectos_pat_*`) + OAuth token (`pos_at_*`)
- Integration recipes for Claude Desktop, Cursor, Windsurf, VS Code, Python SDK

**Sprint 13: Webhooks + REST API**
- REST API v1: messages, tasks, decisions, measurements
- Webhook management with HMAC-SHA256 signed delivery
- 11 event types with 3 retries + exponential backoff
- Auto-disable after 10 consecutive failures

**Sprint 14: Role Marketplace**
- 12 community role templates seeded
- Browse/search with category and tag filtering
- Role detail page with YAML install snippet
- Public REST API for marketplace

**Sprint 15: Performance**
- Token bucket rate limiter (3 tiers)
- LRU cache with TTL and eviction stats
- Request timing with `X-Response-Time` header
- Enhanced `/api/health?verbose=true` diagnostics

### Phase 4 — Polish & Launch (Sprints 16-20)

**Sprint 16: Security Hardening**
- Content Security Policy (CSP) with dev/prod modes + nonce support
- CSRF origin validation (Edge-compatible Web Crypto API)
- Input sanitization: XSS, path traversal, control characters
- Sensitive data redaction for audit logs
- Dependabot scanning (npm, Docker, GitHub Actions)

**Sprint 17: Production Deployment**
- Multi-stage Docker build (standalone Next.js, non-root user)
- Docker Compose with Caddy (auto-HTTPS, HTTP/3)
- Backup scripts: pg_dump + GPG encryption + rotation
- Prometheus metrics + Grafana dashboards
- Alert rules: error rate, latency, memory, service health

**Sprint 18: Marketing + Documentation**
- Marketing landing page: hero, features, how-it-works, CTA
- Documentation hub with API reference, guides
- Full API docs: auth, endpoints, webhooks, error codes, events
- Guides: quick start, Claude Desktop, self-hosting, manifest, OAuth
- Public demo page (read-only ViPLC project)

**Sprint 19: Final Polish**
- SEO: Open Graph, Twitter cards, structured metadata
- Accessibility: skip-to-content, ARIA landmarks, focus management
- Loading skeletons + error boundaries for all public routes
- README.md for GitHub
- 55 new tests for public pages, middleware, demo store

**Sprint 20: Launch**
- CHANGELOG.md (this file)
- CONTRIBUTING.md for open source contributors
- CI pipeline hardened (removed continue-on-error)
- Package version bumped to 1.0.0
- Launch checklist documentation

---

### Summary

| Metric | Value |
|---|---|
| Total sprints | 20 |
| Test suites | 43+ files |
| Tests | 603+ |
| Routes | 48 |
| MCP tools | 6 core + extensible |
| Governance rules | 5 |
| OAuth | 2.1 (DCR + PKCE) |
| Webhook events | 11 |
| Role templates | 12 |
| Security headers | 12+ |

Built with Next.js 16, React 19, PostgreSQL 16, Drizzle ORM, and the Model Context Protocol.
