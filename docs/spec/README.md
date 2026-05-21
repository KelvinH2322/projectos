# ProjectOS — Multi-Project AI-Native Command Center

> **Tagline:** "Slack + Notion + Linear + Tableau — reimagined for the AI-native solo founder."

This is the **specification + design document set** for ProjectOS, intended to be
**forked into its own repository** as a standalone product.

---

## What is ProjectOS?

ProjectOS is a self-hosted web application (with optional Tauri desktop wrapper)
that replaces the patchwork of tools a modern founder needs:

- ❌ Slack (chat) + Notion (docs) + Linear (sprints) + Tableau (KPIs)
- ❌ Confluence (wiki) + ClickUp (PM) + Cal (meetings) + Loom (videos)
- ✅ **ProjectOS** — single source of truth, AI-native, file-system-integrated

The key insight: **AI Executive Agents** (CTO/CPO/CQO/CFO/PMO) are first-class
citizens, not bolt-on bots. They participate in every channel, every decision,
every sprint planning — autonomously.

---

## Where this came from

This spec was extracted from the ViPLC project's needs:
- Solo founder + Claude Code building industrial PLC
- Needed a way to manage Master Plan, sprints, decisions, KPIs, conversations
- Existing tools (Slack, Linear) require subscription + don't have AI agents
- Realized this generalizes to ALL solo-founder-with-AI workflows

→ Hence ProjectOS as a separate, reusable product.

---

## Document Structure (read in order)

```
projectos/
├── README.md                       ← You are here
├── 00-INDEX.md                     ← Navigation, status tracker
├── 01-VISION.md                    ← Why ProjectOS, problem space
├── 02-ARCHITECTURE.md              ← System design, data flow, components
├── 03-TECH-STACK.md                ← Tech choices with rationale
├── 04-DATABASE-SCHEMA.md           ← Postgres schema (full DDL + Drizzle)
├── 05-API-DESIGN.md                ← tRPC routers, SSE channels, REST
├── 06-UI-DESIGN.md                 ← 7 modules with detailed mockups
├── 07-AI-INTEGRATION.md            ← Anthropic SDK, agent orchestration
├── 08-FILE-SYNC.md                 ← chokidar + git integration
├── 09-TEMPLATES-SPEC.md            ← Project template format
├── 10-MULTI-PROJECT-MODEL.md       ← Workspace/Project hierarchy
├── 11-AUTH-SECURITY.md             ← NextAuth, RBAC, audit logs
├── 12-DEPLOYMENT.md                ← Docker Compose, env, production
├── 13-MIGRATION-TO-TAURI.md        ← Desktop wrap (Phase 2)
├── 14-ROADMAP.md                   ← 4 phases with sprint breakdown
├── 15-FORK-GUIDE.md                ← How to fork into your own repo
└── examples/
    ├── industrial-template.json    ← Hardware/PLC template
    ├── saas-template.json          ← SaaS web app template
    └── consulting-template.json    ← Consulting engagement template
```

---

## Quick Decision Summary

| Aspect | Choice | Why |
|--------|--------|-----|
| **App type** | Hybrid (web-first, Tauri later) | Browser ubiquity + future desktop |
| **Frontend** | Next.js 15 App Router | Full-stack TS, mature, fast |
| **UI** | shadcn/ui + Tremor + Tailwind | Beautiful, own the code |
| **Database** | PostgreSQL 16 + Drizzle | Production-grade from day 1 |
| **Real-time** | Server-Sent Events + Redis | Simpler than WebSocket initially |
| **AI** | Anthropic SDK + Vercel AI SDK | Streaming, tool use, prompt caching |
| **Search** | Postgres FTS → Meilisearch | Built-in first, upgrade later |
| **Auth** | NextAuth.js v5 | Industry standard |
| **Deploy** | Docker Compose | Self-host on any VPS |

---

## Phase Plan (24 weeks to v1.0)

```
Phase 0: Setup           Week 1       — Repo, CI, environments
Phase 1: MVP             Week 2-9     — Core modules, single project
Phase 2: Multi-project   Week 10-15   — Templates, portfolio view
Phase 3: AI Power        Week 16-21   — Council sessions, auto-reports
Phase 4: Polish + Tauri  Week 22-24   — Desktop app wrap, GA release
```

---

## How to Use This Spec

### Option A: Fork into new repo (Recommended)

```bash
# Create new repo for ProjectOS as standalone product
cd ~/projects
mkdir projectos && cd projectos
git init

# Copy spec from ViPLC
cp -r ~/viplc/docs/templates/projectos/* ./docs/

# Initialize Next.js + Postgres
npx create-next-app@latest . --typescript --tailwind --app
npm install drizzle-orm drizzle-kit postgres
npm install @anthropic-ai/sdk ai
npm install next-auth@beta
docker compose up -d  # starts Postgres + Redis

# Follow 15-FORK-GUIDE.md from here
```

### Option B: Read-only reference

Keep the spec in `~/viplc/docs/templates/projectos/` and reference it.
Build later when ViPLC reaches Phase 4 (Year 2).

---

## License Recommendation (when you fork)

- **MIT** if you want maximum adoption + can monetize via hosting service
- **AGPL** if you want to prevent commercial forks (Mongo-style)
- **BSL** (Business Source License) if you want to be like Sentry/CockroachDB

---

## Authors & Credits

- **Original concept:** Founder + Claude Code (during ViPLC Day 1)
- **Inspired by:** Linear (UX), Notion (docs), Slack (chat), Tremor (dashboards)
- **AI patterns from:** [ECC](https://github.com/affaan-m/ECC)

---

**Status:** SPEC v0.1 — Day 1
**Next:** Read `00-INDEX.md` for navigation, then `01-VISION.md` to start.
