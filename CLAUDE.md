@AGENTS.md

# ProjectOS — Persistent Context for Claude Code

> Always-loaded memory. **DO NOT delete this file.**

---

## Mission

Build **ProjectOS** — a multi-project AI-native command center that replaces
Slack + Notion + Linear + Tableau for solo founders and small teams using
Claude Code.

## Status

- **Phase:** v1.0 PUBLIC BETA — All 20 sprints complete
- **Started:** Day 1
- **Repo:** `C:\Users\khoah\projectos`
- **Source spec:** `./docs/spec-v2/` (canonical) — `./docs/spec/` (legacy)
- **Branch:** `vong-1A`
- **Tests:** 603 pass (43 files) | TypeScript clean | Production build ✓
- **Routes:** 49 (ƒ dynamic + ○ static)
- **Version:** 1.0.0

### Vòng 1 sprint log

| Sprint | Theme | Status |
|---|---|---|
| Tuần 1 | Schema v2 + manifest parser + RLS + file watcher | ✓ |
| Tuần 2 | Governance Engine: 5 rules + runner + notifications | ✓ |
| Tuần 3 | MCP server: auth, roles, tools, dispatcher | ✓ |
| Tuần 4 | Conversation Hub: channels, mentions, slash commands | ✓ |
| Tuần 5 | Project View: 6 tabs (Dashboard, Tasks, Decisions, Knowledge, Timeline, KPIs) | ✓ |
| Tuần 6 | Settings: Members, Agents, Rules, Manifest, Audit + ViPLC migration script | ✓ |

### Vòng 2 sprint log

| Sprint | Theme | Status |
|---|---|---|
| Tuần 7 | Multi-project + portfolio + Drizzle adapter | ✓ |
| Tuần 8 | Custom roles via manifest + MCP integration | ✓ |
| Tuần 9 | Multi-user + Postgres wire-up (lazy DB, session, seed) | ✓ |
| Tuần 10 | Polish + error boundaries + loading states + onboarding | ✓ |

### Vòng 3 sprint log

| Sprint | Theme | Status |
|---|---|---|
| Tuần 11 | OAuth 2.1 + DCR + PKCE + token endpoints | ✓ |
| Tuần 12 | MCP HTTP transport + vendor recipes | ✓ |
| Tuần 13 | Webhooks + REST API + HMAC delivery | ✓ |
| Tuần 14 | Role Marketplace — browse, search, install snippets | ✓ |
| Tuần 15 | Performance + stability — rate limiter, cache, diagnostics | ✓ |

### Vòng 4 sprint log

| Sprint | Theme | Status |
|---|---|---|
| Tuần 16 | Security hardening — CSP, CSRF, sanitizer, redaction | ✓ |
| Tuần 17 | Production deployment — Docker, Caddy, backup, monitoring | ✓ |
| Tuần 18 | Marketing site + docs | ✓ |
| Tuần 19 | Buffer + final polish — SEO, a11y, loading states, README, tests | ✓ |
| Tuần 20 | Launch — CHANGELOG, CONTRIBUTING, CI hardened, v1.0.0 | ✓ |

## Non-Negotiables

1. **Read `docs/spec-v2/` before any architectural change** — the spec is source of truth.
2. **Type-safe end-to-end** — Zod + Drizzle. No `any` without justification.
3. **Server Components by default** — opt into `'use client'` only when needed.
4. **No secrets in client bundles** — `ANTHROPIC_API_KEY` must never leave server.
5. **All AI agent inputs must be secret-scrubbed** before sending to Anthropic.
6. **Database changes require migration** — never edit production schema directly.
7. **Every protected route must validate session** — middleware + auth guards.
8. **All file system access must be path-validated** — no `../` escapes.
9. **Heed Next.js 16 changes** — read `node_modules/next/dist/docs/` when in doubt.

## Architecture Quick Reference

```
Frontend:  Next.js 16 App Router + React 19 + Tailwind v4 + shadcn/ui
State:     TanStack Query (server state) + Zustand (UI state)
Database:  PostgreSQL 16 + Drizzle ORM (lazy init, InMemory fallback)
Cache:     Redis 7 (Pub/Sub + BullMQ)
Auth:      NextAuth v5 (Credentials + JWT sessions, dev-mode fallback)
AI:        Anthropic SDK + Vercel AI SDK
MCP:       @modelcontextprotocol/sdk (6 built-in roles + custom roles)
Files:     chokidar (watch) + simple-git (commit) + gray-matter (frontmatter)
Deploy:    Docker Compose → Tauri wrap in Phase 4
```

### Key Patterns (Vòng 2)

- **Store provider**: `USE_DB=true` → Drizzle store, else InMemory
- **Lazy DB**: `hasDb()` / `getDb()` — no throw at import time
- **Session helpers**: `getCurrentUser()` returns DEV_USER when no DB
- **Access guards**: `requireWorkspaceAccess()`, `requireProjectAccess()`
- **Custom roles**: `manifest.yaml` → `getAllRoles()` merges built-in + custom
- **DB seed**: `npm run db:seed` — idempotent via `onConflictDoNothing()`

### Key Patterns (Vòng 4)

- **Security headers**: `applySecurityHeaders()` in middleware — CSP, HSTS, Permissions-Policy, COOP/CORP
- **CSP**: `buildCsp()` with dev mode relaxation (unsafe-eval for HMR) + nonce support
- **CSRF**: Origin/Referer validation in middleware, double-submit cookie for forms
- **Input sanitization**: `sanitizeText()` pipeline — strip control chars, HTML, enforce length
- **Path safety**: `sanitizePath()` / `isSafePathSegment()` — reject traversal + null bytes
- **Data redaction**: `redactObject()` deep-scrubs tokens/passwords before logging
- **Edge-compatible crypto**: CSRF uses Web Crypto API (`globalThis.crypto`), no Node.js `crypto`
- **Dependabot**: `.github/dependabot.yml` — weekly npm + Docker + GitHub Actions scanning
- **Docker production**: Multi-stage Dockerfile → standalone Next.js, non-root user, health check
- **Caddy reverse proxy**: Auto-HTTPS (Let's Encrypt), HTTP/3, gzip/zstd, access logging
- **Backup**: `scripts/backup/backup-db.sh` — pg_dump + compression + GPG encryption + rotation
- **Prometheus metrics**: `/api/metrics` — counters, histograms, gauges, memory, uptime
- **Alerting**: `deploy/monitoring/alerts.yml` — error rate, latency, memory, service health
- **Marketing landing**: `src/app/page.tsx` — hero, features, how-it-works, CTA, footer
- **Docs hub**: `src/app/docs/page.tsx` — 4 doc cards + quick reference sections
- **API reference**: `src/app/docs/api/page.tsx` — endpoints, auth, webhooks, error codes
- **Guides**: `src/app/docs/guides/page.tsx` — quick start, Claude Desktop, self-hosting, manifest, OAuth
- **Demo page**: `src/app/demo/page.tsx` — read-only ViPLC project with dashboard, tasks, decisions, KPIs
- **Public routes**: `/demo`, `/docs`, `/docs/api`, `/docs/guides` — no auth required
- **SEO metadata**: Root layout has OG/Twitter/robots; pages use title template `%s — ProjectOS`
- **Skip-to-content**: `<a href="#main-content">` in root layout for keyboard accessibility
- **Landmarks**: All public pages have `id="main-content"`, nav has `aria-label`
- **Error boundaries**: `/demo/error.tsx` graceful fallback, `/demo/loading.tsx` skeleton
- **README.md**: Full project overview, quick start, architecture, security summary
- **CHANGELOG.md**: v1.0.0 release notes — all 20 sprints documented
- **CONTRIBUTING.md**: Dev setup, code standards, PR process, test requirements
- **Launch checklist**: `/docs/launch` — deploy, configure, connect, verify steps
- **CI hardened**: Removed `continue-on-error` from test job, tests must pass
- **v1.0.0**: Package version bumped, description/author/license/repository added

### Key Patterns (Vòng 3)

- **OAuth 2.1**: DCR + PKCE (S256) + token rotation + revocation (RFC 7009)
- **MCP transport**: Streamable HTTP via `WebStandardStreamableHTTPServerTransport`
- **Dual auth**: API key (`projectos_pat_*`) + OAuth token (`pos_at_*`) → `McpIdentity`
- **REST API**: `/api/v1/*` — messages, tasks, measurements, decisions with Bearer auth
- **Webhook delivery**: HMAC-SHA256 signing, 3 retries with exponential backoff
- **Auto-disable**: 10 consecutive webhook failures → `active = false`
- **Event emitter**: fire-and-forget via `emitSafe()` — never blocks API response
- **globalThis singletons**: `getWebhookStore()`, `getMessageStore()`, `getOAuthStore()`
- **Role marketplace**: 12 seeded templates, category/tag/text search, install snippets
- **YAML snippets**: `generateInstallSnippet()` → paste into `manifest.yaml` custom_roles
- **Rate limiter**: token bucket per identity, 3 tiers (default/api/webhook), `Retry-After` headers
- **LRU cache**: generic TTL-based cache with eviction, hit/miss stats, `getCache()` singleton
- **Request timing**: `RequestTimer` with marks, `X-Response-Time` header, slow request detection
- **Health diagnostics**: `/api/health?verbose=true` → memory, caches, rate limiters, runtime info

## Commands Cheatsheet

```bash
# Dev environment
npm run docker:dev:up         # Start Postgres + Redis
npm run docker:dev:logs       # Watch logs
npm run docker:dev:down       # Stop

# Database
npm run db:generate           # Generate migration from schema
npm run db:push               # Push schema to DB (dev only)
npm run db:migrate            # Apply migrations (production)
npm run db:studio             # Open Drizzle Studio (visual DB browser)
npm run db:seed               # Seed demo data (idempotent)

# Development
npm run dev                   # Start Next.js dev server
npm run build                 # Production build

# Production
docker compose -f docker-compose.prod.yml up -d       # Full stack
docker compose -f docker-compose.prod.yml logs -f app  # Watch app logs
./scripts/backup/backup-db.sh                          # Manual backup
./scripts/backup/restore-db.sh <file>                  # Restore from backup
```

### Postgres Quick Start

```bash
npm run docker:dev:up    # 1. Start Postgres
npm run db:push          # 2. Push schema
npm run db:seed          # 3. Seed demo data
# Set USE_DB=true in .env.local
npm run dev              # 4. Start app in Postgres mode
```

## Reading Path for New Sessions

1. **This file (CLAUDE.md)** — non-negotiables + status
2. `AGENTS.md` — Next.js 16 breaking changes warning
3. `docs/spec-v2/00-INDEX.md` — navigation map
4. `docs/spec-v2/01-VISION-AND-ARCHITECTURE.md` — system design
5. `docs/spec-v2/05-DATABASE-SCHEMA.md` — data model
6. `docs/spec-v2/09-ROADMAP.md` — what to build next

## Forbidden

- `any` type without `// eslint-disable-next-line` + reason comment
- Inline SQL in routers (use Drizzle query builder)
- Direct database access from React Components (always go through stores)
- `localStorage` for sensitive data (use httpOnly cookies)
- Secrets in markdown files (only in `.env.local`)

## Key Files

- `src/lib/db/schema.ts` — All database tables
- `src/lib/db/index.ts` — Lazy DB initialization (hasDb/getDb)
- `src/lib/auth/config.ts` — NextAuth configuration
- `src/lib/auth/session.ts` — Session helpers (getCurrentUser, requireUser)
- `src/lib/auth/access.ts` — Access guards
- `src/lib/auth/custom-roles.ts` — Custom role resolver (extends chain)
- `src/lib/project/provider.ts` — Store provider (InMemory ↔ Drizzle)
- `src/lib/project/drizzle-store.ts` — Drizzle ProjectStore (15 methods)
- `src/lib/mcp/dispatcher.ts` — MCP tool dispatcher
- `src/lib/mcp/auth.ts` — MCP auth middleware (API key + OAuth → McpIdentity)
- `src/app/mcp/route.ts` — MCP Streamable HTTP transport
- `src/lib/oauth/types.ts` — OAuth 2.1 type system
- `src/lib/oauth/store.ts` — InMemoryOAuthStore
- `src/lib/api/helpers.ts` — REST API shared auth + response helpers
- `src/lib/webhooks/types.ts` — Webhook event types + schemas
- `src/lib/webhooks/store.ts` — InMemoryWebhookStore
- `src/lib/webhooks/delivery.ts` — HMAC signing + HTTP delivery with retry
- `src/lib/webhooks/emitter.ts` — Fire-and-forget event emitters
- `src/lib/marketplace/types.ts` — Role template types + Zod schemas
- `src/lib/marketplace/store.ts` — InMemoryMarketplaceStore
- `src/lib/marketplace/seed.ts` — 12 community role template seeds
- `src/lib/marketplace/snippet.ts` — YAML install snippet generator
- `src/lib/perf/rate-limiter.ts` — Token bucket rate limiter
- `src/lib/perf/cache.ts` — LRU cache with TTL
- `src/lib/perf/timing.ts` — Request timing + stats aggregator
- `src/lib/security/headers.ts` — CSP builder + security header applier
- `src/lib/security/sanitize.ts` — XSS escape, path traversal, input sanitization
- `src/lib/security/csrf.ts` — Origin validation + CSRF token (Edge-compatible)
- `src/lib/security/redact.ts` — Token/secret/password redaction for logs
- `src/lib/security/index.ts` — Barrel export
- `src/lib/monitoring/metrics.ts` — Prometheus metrics collector (counters, histograms, gauges)
- `src/app/api/metrics/route.ts` — Prometheus exposition endpoint
- `src/middleware.ts` — Route protection + CSRF + security headers
- `Dockerfile` — Multi-stage production build (standalone)
- `docker-compose.prod.yml` — Production stack (Caddy + App + Postgres + Redis)
- `Caddyfile` — Reverse proxy + auto-HTTPS
- `scripts/backup/backup-db.sh` — Daily pg_dump with rotation + optional encryption
- `scripts/backup/restore-db.sh` — Disaster recovery restore
- `scripts/seed-db.ts` — Postgres seed script
- `src/app/page.tsx` — Marketing landing page (hero, features, CTA)
- `src/app/docs/page.tsx` — Documentation hub
- `src/app/docs/api/page.tsx` — API reference (endpoints, auth, webhooks, errors)
- `src/app/docs/guides/page.tsx` — Guides (quick start, Claude Desktop, self-hosting, manifest, OAuth)
- `src/app/demo/page.tsx` — Public demo (read-only ViPLC project view)

## System-modified Files (DO NOT REVERT)

- `src/lib/mcp/dispatcher.ts` — uses `type AnyTool = Tool<any, any>` with eslint-disable
- `src/lib/mcp/tools/index.ts` — uses `type AnyTool = Tool<unknown, unknown>` with casts
- `docs/sprint-status.yaml` — has user edits

---

**Last updated:** v1.0.0 — All 20 sprints complete (Tuần 1–20)
