# 03 — Tech Stack (with version pins + rationale)

## Frontend

### Next.js 15 (App Router)
```
"next": "^15.0.0"
```
- **Why:** Full-stack TypeScript, RSC for fast loads, mature ecosystem
- **Alternatives considered:** Remix (newer, smaller community), SvelteKit (less React talent)

### React 19
```
"react": "^19.0.0"
"react-dom": "^19.0.0"
```
- **Why:** RSC support, `use()` hook, transitions API
- **Note:** Compatibility matrix carefully

### TypeScript 5.6+
```
"typescript": "^5.6.0"
```
- **Why:** Strict mode mandatory; `satisfies` operator for type safety
- **Config:** `strict: true`, `noUncheckedIndexedAccess: true`

### Tailwind CSS 4
```
"tailwindcss": "^4.0.0"
```
- **Why:** CSS-in-JS overhead avoided, atomic classes, design system fit

### shadcn/ui
```
# Not a dep — copied source code via CLI
npx shadcn@latest init
npx shadcn@latest add button card dialog input select tabs sheet
```
- **Why:** You own the components, no version lock-in, beautiful defaults
- **Components used:** Button, Card, Dialog, DropdownMenu, Sheet, Tabs, Toast, Command (⌘K)

### Tremor 3.x
```
"@tremor/react": "^3.18.0"
```
- **Why:** Dashboard-specific components (Area chart, Donut, KPI cards)
- **Use for:** Analytics module ONLY (not general UI)

### Recharts (for custom charts)
```
"recharts": "^2.13.0"
```
- **Why:** Composable, works well with Tremor
- **Use for:** Burndown chart, Latency time series

### TanStack Query 5
```
"@tanstack/react-query": "^5.59.0"
```
- **Why:** Best-in-class server state management, optimistic updates
- **Pattern:** All tRPC calls go through QueryClient

### Zustand
```
"zustand": "^5.0.0"
```
- **Why:** Tiny, no boilerplate, perfect for UI state
- **Use for:** Sidebar collapsed, theme, active channel

### React Hook Form + Zod
```
"react-hook-form": "^7.53.0"
"zod": "^3.23.0"
"@hookform/resolvers": "^3.9.0"
```
- **Why:** Performance, type-safe validation, shared Zod schemas with backend

### react-markdown + ecosystem
```
"react-markdown": "^9.0.0"
"remark-gfm": "^4.0.0"
"rehype-highlight": "^7.0.0"
"rehype-katex": "^7.0.0"
"remark-math": "^6.0.0"
"mermaid": "^11.4.0"
```
- **Why:** Render markdown documents with code, math, diagrams
- **Use for:** Document viewer, ADR display, message rendering

### Vercel AI SDK
```
"ai": "^4.0.0"
"@ai-sdk/anthropic": "^1.0.0"
```
- **Why:** Streaming responses, tool use, React hooks for chat UI
- **Use for:** Agent chat streaming, council session orchestration

---

## Backend

### Next.js API Routes (App Router style)
- Same Next.js project, `app/api/` directory
- **Why:** One deployment, shared types with frontend

### tRPC 11
```
"@trpc/server": "^11.0.0"
"@trpc/client": "^11.0.0"
"@trpc/react-query": "^11.0.0"
"@trpc/next": "^11.0.0"
```
- **Why:** End-to-end type safety, no codegen, perfect with TanStack Query
- **Alternatives:** GraphQL (overkill for single client), REST (no type safety)

### PostgreSQL 16
```
postgres:16-alpine (Docker image)
```
- **Why:** JSON columns, FTS, time-series partitioning, mature
- **Extensions used:** `pg_trgm` (fuzzy search), `uuid-ossp`

### Drizzle ORM
```
"drizzle-orm": "^0.36.0"
"drizzle-kit": "^0.28.0"
"postgres": "^3.4.0"  // postgres-js driver
```
- **Why:** Type-safe SQL, lightweight, migrations as SQL files
- **Alternatives:** Prisma (heavier, slower), Kysely (more verbose)

### Redis 7
```
redis:7-alpine (Docker image)
"ioredis": "^5.4.0"
```
- **Why:** Pub/Sub for SSE, cache, job queue
- **Use case:** Channel message broadcast, agent response streaming

### BullMQ (job queue on Redis)
```
"bullmq": "^5.20.0"
```
- **Why:** Reliable background jobs (file sync, report generation)
- **Use case:** Heavy agent operations, scheduled reports

### Anthropic SDK
```
"@anthropic-ai/sdk": "^0.32.0"
```
- **Why:** Official SDK, supports prompt caching, tool use
- **Models used:** Claude Sonnet 4 (default), Opus 4 (architecture), Haiku 4 (cheap classifications)

---

## Authentication

### NextAuth v5 (Auth.js)
```
"next-auth": "^5.0.0-beta.25"
"@auth/drizzle-adapter": "^1.7.0"
```
- **Why:** Industry standard, multiple providers, Edge runtime support
- **Initial:** Credentials (email + password)
- **Phase 2:** GitHub OAuth, Google OAuth, Magic link

---

## File System & Git

### chokidar
```
"chokidar": "^4.0.0"
```
- **Why:** Reliable file watcher, cross-platform
- **Config:** Ignore `node_modules`, `.git`, `build/`

### simple-git
```
"simple-git": "^3.27.0"
```
- **Why:** Programmatic git operations (commit, log, diff)
- **Use case:** Auto-commit on document edits, version history

### gray-matter (frontmatter parser)
```
"gray-matter": "^4.0.3"
```
- **Why:** Parse YAML frontmatter from markdown
- **Use case:** Extract metadata from ADRs, stories

---

## Real-time

### Server-Sent Events (native)
- Built into Next.js Route Handlers
- **Why:** Simpler than WebSocket, unidirectional fits our needs
- **Scaling:** Use Redis Pub/Sub as backplane

### EventSource (browser)
- Native browser API
- **Why:** No extra library needed
- **Polyfill:** `event-source-polyfill` for IE11 (not needed)

---

## Search

### Phase 1: PostgreSQL Full-Text Search
- `tsvector` + `tsquery` columns
- GIN indexes
- **Why:** Built-in, no extra service
- **Capacity:** Good up to ~100K documents

### Phase 2: Meilisearch
```
"meilisearch": "^0.45.0"
getmeili/meilisearch:v1.11 (Docker image)
```
- **Why:** Sub-50ms search across millions of docs
- **Trigger:** When user complains FTS is slow

---

## Testing

### Vitest
```
"vitest": "^2.1.0"
"@vitest/ui": "^2.1.0"
```
- **Why:** Fast, Jest-compatible, native ESM

### Playwright
```
"@playwright/test": "^1.48.0"
```
- **Why:** E2E testing, screenshots, multi-browser

### Testing Library
```
"@testing-library/react": "^16.0.0"
"@testing-library/user-event": "^14.5.0"
```
- **Why:** Component testing best practice

---

## Code Quality

### ESLint 9 (flat config)
```
"eslint": "^9.13.0"
"eslint-config-next": "^15.0.0"
"@typescript-eslint/parser": "^8.12.0"
```

### Prettier
```
"prettier": "^3.3.0"
"prettier-plugin-tailwindcss": "^0.6.0"
```

### Husky + lint-staged
```
"husky": "^9.1.0"
"lint-staged": "^15.2.0"
```
- **Why:** Pre-commit hooks for format + lint

---

## DevOps

### Docker Compose (Phase 1 deployment)
```yaml
# docker-compose.yml
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
  redis:
    image: redis:7-alpine
  app:
    build: .
  worker:
    build: .
    command: node worker/index.js
  caddy:
    image: caddy:2-alpine
```

### Caddy 2 (reverse proxy + HTTPS)
```
caddy:2-alpine (Docker image)
```
- **Why:** Auto HTTPS via Let's Encrypt, simpler than Nginx for solo
- **Alternatives:** Nginx (more config), Traefik (more features)

### GitHub Actions (CI/CD)
- Run on push: lint, type-check, test
- Run on main: build Docker images, push to GHCR
- Optional: deploy to VPS via SSH

---

## Phase 2: Tauri (Desktop wrap)

### Tauri 2
```
"@tauri-apps/cli": "^2.1.0"
"@tauri-apps/api": "^2.1.0"
```
- **Why:** 15MB bundle vs Electron 200MB, Rust security model
- **Pattern:** Wrap the same Next.js app, expose file system as Tauri command

---

## Total Dependency Count

- Frontend: ~25 direct deps
- Backend: ~15 direct deps
- DevDeps: ~10
- **Total managed:** ~50 (small for a Next.js app)

## Version Update Policy

- **Lock major versions** in package.json (use `^` for minor/patch only)
- **Weekly automated PRs** for security updates (Dependabot)
- **Quarterly major version review** (Next.js, React, etc.)
- **Never auto-merge major** — always manual review

---

## Cost Estimate (self-hosted)

### Phase 1: Solo (1 user)
- VPS (Hetzner CX31, 4GB RAM, 2 vCPU): **€8/month**
- Domain: **$12/year**
- Backups (Hetzner Storage Box 100GB): **€3/month**
- Anthropic API (typical solo founder usage): **$30-100/month**
- **Total: ~$50-150/month**

### Phase 2: Team of 5
- VPS upgrade (Hetzner CCX23, 16GB RAM, 4 vCPU): **€32/month**
- Same backups + domain
- Anthropic API (5 users): **$150-500/month**
- **Total: ~$200-600/month**

Compare to Slack + Notion + Linear stack:
- Slack: 5 × $7 = **$35/month**
- Notion: 5 × $10 = **$50/month**
- Linear: 5 × $8 = **$40/month**
- Tableau or Metabase Pro: **$85/month**
- **Total: ~$210/month** + no AI

→ ProjectOS is **cheaper AND more powerful** at any team size.
