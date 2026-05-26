# ProjectOS

**AI-native project management for teams that work with AI agents.**

ProjectOS replaces Slack + Notion + Linear + Tableau with one MCP-native platform where humans and AI collaborate through the Model Context Protocol.

## Features

- **AI agents as teammates** — PMO advisors, QA reviewers, architects connected via MCP
- **5 governance rules** — Phase gates, WIP limits, decision latency, output vs activity, lead measures
- **Conversation hub** — Channels, threads, @mentions for human + AI collaboration
- **KPI dashboards** — Track lead and lag measures with real-time charts
- **OAuth 2.1 + RBAC** — PKCE, API keys, per-role permissions, CSRF protection
- **Role marketplace** — Browse and install community agent role templates
- **Webhooks + REST API** — 11 event types with HMAC-SHA256 signed delivery
- **Self-hostable** — Docker Compose with Caddy auto-HTTPS, own your data
- **manifest.yaml driven** — Define projects, roles, KPIs, and rules in version-controlled YAML

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router) + React 19 + Tailwind v4 + shadcn/ui |
| Database | PostgreSQL 16 + Drizzle ORM |
| Cache | Redis 7 |
| Auth | NextAuth v5 (Credentials + JWT) |
| AI Protocol | MCP (Model Context Protocol) — Streamable HTTP |
| Auth Protocol | OAuth 2.1 (DCR + PKCE + token rotation) |
| Deployment | Docker Compose + Caddy (auto-HTTPS) |
| Monitoring | Prometheus + Grafana |

## Quick Start

### Development

```bash
# 1. Clone and install
git clone https://github.com/KelvinH2322/projectos.git
cd projectos
npm install

# 2. Start Postgres + Redis
npm run docker:dev:up

# 3. Push schema and seed data
npm run db:push
npm run db:seed

# 4. Configure environment
cp .env.example .env.local
# Edit .env.local — set USE_DB=true for Postgres mode

# 5. Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

### Production (Docker)

```bash
# 1. Configure
cp .env.production.example .env.production
# Edit .env.production with your domain, secrets, etc.

# 2. Start the full stack
docker compose -f docker-compose.prod.yml up -d

# 3. Seed initial data
docker compose -f docker-compose.prod.yml exec app node scripts/seed-db.js

# 4. Check health
curl https://your-domain.com/api/health
```

## Connect AI Agents

### Claude Desktop

```json
{
  "mcpServers": {
    "projectos": {
      "url": "https://your-domain.com/mcp",
      "headers": {
        "Authorization": "Bearer projectos_pat_YOUR_KEY"
      }
    }
  }
}
```

### Cursor / Other MCP Clients

```json
{
  "mcpServers": {
    "projectos": {
      "url": "https://your-domain.com/mcp",
      "headers": {
        "Authorization": "Bearer projectos_pat_YOUR_KEY"
      }
    }
  }
}
```

Generate API keys in **Settings > Agents** within the app.

## Project Structure

```
src/
  app/                    # Next.js App Router pages
    api/                  # REST API + auth endpoints
    demo/                 # Public demo page
    docs/                 # Documentation pages
    marketplace/          # Role marketplace
    p/[slug]/             # Project views (dashboard, tasks, decisions, etc.)
  components/             # Shared React components (shadcn/ui)
  lib/
    auth/                 # NextAuth config, session helpers, access guards
    db/                   # Drizzle schema, lazy DB init
    governance/           # 5 governance rules + engine runner
    mcp/                  # MCP server, tools, dispatcher, auth
    oauth/                # OAuth 2.1 (DCR, PKCE, tokens)
    project/              # Project store (InMemory + Drizzle)
    security/             # CSP, CSRF, sanitization, redaction
    webhooks/             # Webhook store, HMAC delivery, events
    marketplace/          # Role templates, search, install snippets
    perf/                 # Rate limiter, LRU cache, request timing
    monitoring/           # Prometheus metrics collector
tests/                    # Vitest test suites (548+ tests)
scripts/                  # DB seed, backup/restore
deploy/                   # Monitoring configs (Prometheus, Grafana)
```

## Scripts

```bash
npm run dev               # Development server
npm run build             # Production build
npm run db:push           # Push schema to DB
npm run db:seed           # Seed demo data
npm run db:studio         # Drizzle Studio (visual DB browser)
npm run docker:dev:up     # Start dev Postgres + Redis
npm run docker:dev:down   # Stop dev services
```

## Architecture

ProjectOS uses a **store provider pattern** — `USE_DB=true` switches from InMemory stores to Drizzle-backed PostgreSQL. This allows the app to run without a database for development and demos.

Key architectural decisions:
- **Server Components by default** — client components only when needed
- **Lazy DB initialization** — `hasDb()` / `getDb()` prevent crashes at import time
- **Dual auth** — API keys (`projectos_pat_*`) and OAuth tokens (`pos_at_*`)
- **Edge-compatible security** — CSRF uses Web Crypto API, no Node.js `crypto`
- **globalThis singletons** — InMemory stores persist across hot reloads in dev

## Security

- CSP + HSTS + Permissions-Policy security headers
- CSRF origin validation for state-changing requests
- Input sanitization (XSS, path traversal, control characters)
- Sensitive data redaction in logs
- Rate limiting with token bucket algorithm
- HMAC-SHA256 webhook signatures
- Dependabot scanning (npm, Docker, GitHub Actions)

See [SECURITY.md](SECURITY.md) for vulnerability reporting.

## License

MIT
