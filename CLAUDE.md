@AGENTS.md

# ProjectOS — Persistent Context for Claude Code

> Always-loaded memory. **DO NOT delete this file.**

---

## Mission

Build **ProjectOS** — a multi-project AI-native command center that replaces
Slack + Notion + Linear + Tableau for solo founders and small teams using
Claude Code.

## Status

- **Phase:** Vòng 1 (Foundation MVP) — **COMPLETE** ✅
- **Started:** Day 1
- **Repo:** `C:\Users\khoah\projectos`
- **Source spec:** `./docs/spec-v2/` (canonical) — `./docs/spec/` (legacy)
- **Branch:** `vong-1A`
- **Tests:** 218 pass | TypeScript clean | Production build ✓

### Vòng 1 sprint log

| Sprint | Theme | Status |
|---|---|---|
| Tuần 1 | Schema v2 + manifest parser + RLS + file watcher | ✓ |
| Tuần 2 | Governance Engine: 5 rules + runner + notifications | ✓ |
| Tuần 3 | MCP server: auth, roles, tools, dispatcher | ✓ |
| Tuần 4 | Conversation Hub: channels, mentions, slash commands | ✓ |
| Tuần 5 | Project View: 6 tabs (Dashboard, Tasks, Decisions, Knowledge, Timeline, KPIs) | ✓ |
| Tuần 6 | Settings: Members, Agents, Rules, Manifest, Audit + ViPLC migration script | ✓ |

### Next: Vòng 2 — Multi-project + Postgres binding

## Non-Negotiables

1. **Read `docs/spec/` before any architectural change** — the spec is source of truth.
2. **Type-safe end-to-end** — tRPC + Zod + Drizzle. No `any` without justification.
3. **Server Components by default** — opt into `'use client'` only when needed.
4. **No secrets in client bundles** — `ANTHROPIC_API_KEY` must never leave server.
5. **All AI agent inputs must be secret-scrubbed** before sending to Anthropic.
6. **Database changes require migration** — never edit production schema directly.
7. **Every protected route must validate session** — middleware + tRPC procedure.
8. **All file system access must be path-validated** — no `../` escapes.
9. **Heed Next.js 16 changes** — read `node_modules/next/dist/docs/` when in doubt.

## Architecture Quick Reference

```
Frontend:  Next.js 16 App Router + React 19 + Tailwind v4 + shadcn/ui
State:     TanStack Query (server state) + Zustand (UI state)
API:       tRPC v11 + Zod + superjson
Database:  PostgreSQL 16 + Drizzle ORM
Cache:     Redis 7 (Pub/Sub + BullMQ)
Auth:      NextAuth v5 (Credentials → OAuth in Phase 2)
AI:        Anthropic SDK + Vercel AI SDK
Files:     chokidar (watch) + simple-git (commit) + gray-matter (frontmatter)
Deploy:    Docker Compose → Tauri wrap in Phase 4
```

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

# Development
npm run dev                   # Start Next.js dev server
npm run build                 # Production build
```

## Phase 0 — Foundation ✅ COMPLETE

- Repo created with git + LICENSE
- docs/spec/ imported from viplc (16 files + 3 example templates)
- Next.js 16 + TypeScript + Tailwind v4 initialized
- 38 production deps + 13 dev deps installed
- 17 shadcn/ui components added
- Docker Compose (Postgres + Redis) configured
- Drizzle ORM schema (22 tables) + initial migration generated
- tRPC v11 setup with health router
- NextAuth v5 with Credentials provider + login/register pages
- middleware.ts protecting routes
- Home page with health smoke test

## Reading Path for New Sessions

1. **This file (CLAUDE.md)** — non-negotiables + status
2. `AGENTS.md` — Next.js 16 breaking changes warning
3. `docs/spec/00-INDEX.md` — navigation map
4. `docs/spec/02-ARCHITECTURE.md` — system design
5. `docs/spec/04-DATABASE-SCHEMA.md` — data model
6. `docs/spec/14-ROADMAP.md` — what to build next

## Forbidden

- `any` type without `// eslint-disable-next-line` + reason comment
- Inline SQL in routers (use Drizzle query builder)
- Direct database access from React Components (always go through tRPC)
- `localStorage` for sensitive data (use httpOnly cookies)
- Secrets in markdown files (only in `.env.local`)

## Key Files

- `src/lib/db/schema.ts` — All 22 tables
- `src/server/api/trpc.ts` — Procedure builders
- `src/lib/auth/config.ts` — NextAuth configuration
- `src/middleware.ts` — Route protection
- `docs/spec/05-API-DESIGN.md` — Router patterns
- `docs/spec/07-AI-INTEGRATION.md` — Agent patterns

---

**Last updated:** End of Vòng 1 (6 sprints, ~6 weeks of model-time)
