# 14 — Implementation Roadmap (24 weeks to v1.0)

## Overall Timeline

```
Phase 0: Setup           Week 1        — Repo, CI, dev env
Phase 1: MVP             Week 2-9      — Single project, core modules
Phase 2: Multi-project   Week 10-15    — Templates, portfolio
Phase 3: AI Power        Week 16-21    — Council, auto-reports
Phase 4: Polish + Tauri  Week 22-24    — Desktop wrap, GA
```

Each "week" assumes solo founder + Claude Code working ~30 hours/week.

---

## Phase 0: Foundation (Week 1)

**Goal:** Repository ready, CI green, dev environment running.

### Sprint 0.1 — Repo Setup (5 days)

- [ ] Create new GitHub repo `projectos`
- [ ] Initialize Next.js 15 + TypeScript + Tailwind
- [ ] Configure shadcn/ui, install initial components
- [ ] Setup Drizzle ORM + Postgres connection
- [ ] Docker Compose for local dev (Postgres + Redis)
- [ ] Setup NextAuth v5 with credentials provider
- [ ] Configure tRPC + initial router
- [ ] CI: GitHub Actions (lint, type-check, test)
- [ ] Commit conventions + Husky pre-commit
- [ ] CLAUDE.md for the ProjectOS repo (mirroring the spec)

### Sprint 0.2 — Migration scripts (2 days)

- [ ] Drizzle migrations for full schema
- [ ] Seed script (admin user, sample workspace, sample project)
- [ ] DB setup CLI: `npm run db:init`

**Deliverable:** Run `docker compose up && npm run dev` → see login page.

---

## Phase 1: MVP — Single Project (Week 2-9)

**Goal:** Manage a single project (ViPLC) end-to-end. No multi-project yet.

### Sprint 1.1 — Auth + Project Hub (Week 2-3)

- [ ] Login/register pages (shadcn/ui forms)
- [ ] Workspace + project creation flow
- [ ] Folder picker (browser File API) for `folderPath`
- [ ] Project Hub UI (dashboard, see 06-UI-DESIGN.md)
- [ ] Master Plan viewer (renders MASTER_PLAN.md)
- [ ] Sprint info card (just data, no editing yet)

### Sprint 1.2 — Document Sync + Viewer (Week 3-4)

- [ ] chokidar file watcher worker (initial scan)
- [ ] Documents table sync from filesystem
- [ ] Document tree UI (sidebar)
- [ ] Markdown viewer with react-markdown
- [ ] Syntax highlighting (rehype-highlight)
- [ ] Frontmatter parsing
- [ ] FTS search (Postgres `tsvector`)

### Sprint 1.3 — Chat (Channels + Messages) (Week 4-5)

- [ ] Channel list sidebar (left panel)
- [ ] Message thread view
- [ ] Message composer (send, edit, delete own)
- [ ] @mention autocomplete (users only for now)
- [ ] SSE for real-time message updates
- [ ] Optimistic updates via TanStack Query
- [ ] Message reactions
- [ ] Threads (parent → replies)

### Sprint 1.4 — AI Agent Chat (Week 5-6)

- [ ] Anthropic SDK integration
- [ ] Agent runner worker (separate process)
- [ ] Agent registry from SKILL.md files
- [ ] DM with single agent (CTO Agent first)
- [ ] Streaming responses via SSE
- [ ] Agent invocation audit log
- [ ] Cost tracking per call
- [ ] Pre-flight secret scrubbing

### Sprint 1.5 — Decisions (ADRs) (Week 6-7)

- [ ] ADR sync from filesystem (parse markdown)
- [ ] Decision Log UI (list, detail, modal)
- [ ] Status badges (Proposed, Accepted, Deprecated)
- [ ] Approval workflow (mark as approved/rejected)
- [ ] Generate new ADR (form → markdown file)
- [ ] Cross-reference graph (basic: list referenced docs)

### Sprint 1.6 — Sprints + Stories (Week 7-8)

- [ ] Sprint list view
- [ ] Story list (Kanban-style)
- [ ] Create sprint, add stories
- [ ] Story acceptance criteria editor
- [ ] RICE calculator
- [ ] Move stories between sprints
- [ ] Sprint burndown chart

### Sprint 1.7 — Analytics (Week 8-9)

- [ ] KPI dashboard layout
- [ ] Time-series charts (Tremor + Recharts)
- [ ] EVM calculations (PV, EV, AC, CPI, SPI)
- [ ] Risk register UI (table + matrix)
- [ ] Risk heatmap

**Phase 1 Deliverable:**
Founder can fully manage ViPLC project in ProjectOS, replacing
ad-hoc markdown editing in Claude Code for: chat, docs, decisions,
sprints, KPIs, risks.

---

## Phase 2: Multi-Project + Templates (Week 10-15)

**Goal:** Support multiple projects, with reusable templates.

### Sprint 2.1 — Multi-project Plumbing (Week 10-11)

- [ ] Workspace management UI
- [ ] Project switcher in top bar
- [ ] Portfolio dashboard (cross-project view)
- [ ] Multiple file watchers (one per active project)
- [ ] Watcher suspension for inactive projects
- [ ] Project archive flow

### Sprint 2.2 — Templates Engine (Week 11-12)

- [ ] Template JSON schema (Zod validation)
- [ ] Template engine (create project from template)
- [ ] Variable substitution in markdown templates
- [ ] Built-in template: Industrial Hardware
- [ ] Built-in template: SaaS Web App
- [ ] Built-in template: Consulting

### Sprint 2.3 — Template Management (Week 12-13)

- [ ] "Save current project as template" feature
- [ ] Custom templates list
- [ ] Template marketplace UI (browse, install)
- [ ] Template versioning

### Sprint 2.4 — Cross-project Operations (Week 13-14)

- [ ] Global search (⌘K command palette)
- [ ] Global notification center
- [ ] Cross-project KPI comparison
- [ ] Resource utilization dashboard
- [ ] Monthly cost summary across projects

### Sprint 2.5 — Polish + Bug Fixes (Week 14-15)

- [ ] Performance optimization (large project handling)
- [ ] Mobile responsive UI
- [ ] Keyboard shortcuts (vim-style g+d, g+c, etc.)
- [ ] Dark mode polish
- [ ] Onboarding flow for new users

**Phase 2 Deliverable:**
3+ projects manageable in parallel. Templates accelerate new project setup.

---

## Phase 3: AI Power Features (Week 16-21)

**Goal:** AI Council orchestration, auto-generation, semantic search.

### Sprint 3.1 — Council Sessions (Week 16-17)

- [ ] Multi-agent orchestration framework
- [ ] Council session UI (live transcript view)
- [ ] Sprint Review session type
- [ ] Sprint Planning session type
- [ ] Risk Review session type
- [ ] ADR Review session type
- [ ] Session report generation (markdown output to FS)

### Sprint 3.2 — Auto-Generated Reports (Week 17-18)

- [ ] Daily standup auto-generation (cron)
- [ ] Weekly status report
- [ ] Monthly investor update template
- [ ] Custom report builder UI
- [ ] PDF export (puppeteer or @react-pdf)
- [ ] Email delivery (optional)

### Sprint 3.3 — Tool Use (Week 18-19)

- [ ] Tool definitions for agents (file_read, file_search, run_command)
- [ ] Tool execution sandboxing
- [ ] Tool use visualization in chat (e.g., "🔧 reading docs/ADR-012.md...")
- [ ] Streaming tool results
- [ ] Whitelist + validation

### Sprint 3.4 — Semantic Search (Week 19-20)

- [ ] pgvector extension setup
- [ ] Embedding generation (OpenAI or Anthropic)
- [ ] Embedding storage per document/message
- [ ] Hybrid search (FTS + semantic)
- [ ] "Find similar" feature

### Sprint 3.5 — Smart Automation (Week 20-21)

- [ ] Auto-suggest next user story (from backlog patterns)
- [ ] Auto-detect risks from chat (NLP)
- [ ] Auto-link related decisions
- [ ] Smart agent routing (which agent best for this message)
- [ ] Cost optimization (Haiku for simple classifications)

**Phase 3 Deliverable:**
80% of project management is AI-automated. Founder reviews,
agents execute.

---

## Phase 4: Polish + GA (Week 22-24)

**Goal:** Production-ready, public launch.

### Sprint 4.1 — Production Hardening (Week 22)

- [ ] Security audit (run AgentShield)
- [ ] Rate limiting on all endpoints
- [ ] Audit log complete
- [ ] Backup + restore tested
- [ ] Performance testing (load test with k6)
- [ ] Error tracking (Sentry)
- [ ] Health checks + monitoring

### Sprint 4.2 — Documentation + Marketing (Week 23)

- [ ] User documentation site (Docusaurus)
- [ ] Video tutorials (5 min each, 10 videos)
- [ ] Landing page (projectos.dev)
- [ ] Pricing page (free self-host, $20/mo hosted)
- [ ] GitHub README polish
- [ ] CHANGELOG.md
- [ ] LICENSE (MIT recommended)

### Sprint 4.3 — Tauri Wrap (Week 24)

- [ ] Tauri setup + static export config
- [ ] Tauri commands for file ops
- [ ] System tray
- [ ] Native notifications
- [ ] Auto-updater
- [ ] OS keychain for API keys
- [ ] Build pipeline (macOS, Windows, Linux)
- [ ] Code signing setup

**Phase 4 Deliverable:**
Public v1.0 launch — self-host docs, hosted SaaS available,
desktop app on macOS/Windows/Linux.

---

## Post-Launch Roadmap (Year 2)

### v1.1 — Team Mode (Month 7-9)
- Multi-user authentication
- Real-time collaboration
- Role-based permissions
- Notification preferences

### v1.2 — Integrations (Month 10-12)
- GitHub webhook (commits → activity feed)
- Email integration (forward to channels)
- Calendar integration (Cal.com)
- Slack mirror (post to Slack for visibility)
- Linear/Jira import

### v1.3 — Advanced AI (Year 2 Q2)
- Voice notes (Whisper)
- Image understanding (UI mockups)
- Custom skill marketplace
- Agent fine-tuning per project

### v1.4 — Enterprise (Year 2 Q3-Q4)
- SSO (Okta, Azure AD)
- Audit log compliance reports
- Self-hosted with HA
- Custom branding
- SLA support

---

## Sprint Velocity Calibration

Assume after 3 sprints:
- **Initial velocity:** 15 SP/sprint
- **Stable velocity:** 20-25 SP/sprint
- **With agents helping (Phase 3+):** 30-35 SP/sprint

Story point reference:
- 1 SP = 2-4 hours
- 3 SP = 1 day
- 8 SP = 1 week
- 13 SP = split into smaller

---

## Risk Management

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Anthropic API price increase | M | H | Cost budget alerts, fallback models |
| Postgres + Drizzle compatibility issue | M | M | Pin versions, integration tests |
| File watcher resource exhaustion | M | M | Suspension policy, per-project limits |
| User project folders inaccessible (perms) | M | M | Path validation, helpful errors |
| Tauri breaking changes (v2 → v3) | L | M | Delay Tauri until v2 stable |
| Solo founder burnout (24 weeks!) | H | H | Mandatory rest days, smaller sprints |

---

## Definition of Done (per sprint)

- [ ] All sprint stories completed OR explicitly pushed to next sprint
- [ ] Tests passing (>80% coverage on new code)
- [ ] No new TypeScript errors
- [ ] No new ESLint warnings
- [ ] Documentation updated for changed features
- [ ] CHANGELOG.md updated
- [ ] Demo recorded (5min video)
- [ ] Deployed to staging environment
- [ ] Brief retrospective written

---

## Sprint 0.1 — Detailed Story Breakdown (example)

To show the level of detail expected:

```
Sprint 0.1: Repo Setup (Week 1, days 1-5)
============================================

Story PO-001: Create GitHub repo with initial setup
  - Effort: 1 SP
  - Acceptance:
    - [ ] Repo exists at github.com/{user}/projectos
    - [ ] LICENSE file (MIT)
    - [ ] README.md with project description
    - [ ] .gitignore for Node.js project

Story PO-002: Initialize Next.js 15 + TypeScript
  - Effort: 2 SP
  - Acceptance:
    - [ ] `npx create-next-app@latest` with App Router, TS, Tailwind
    - [ ] Strict TypeScript config
    - [ ] Runs with `npm run dev`
    - [ ] First page deployed to Vercel for verification

Story PO-003: Install + configure shadcn/ui
  - Effort: 1 SP
  - Acceptance:
    - [ ] `npx shadcn@latest init`
    - [ ] Initial 8 components installed (Button, Card, Dialog, etc.)
    - [ ] Theme configured (light + dark)

Story PO-004: Setup Postgres + Drizzle
  - Effort: 3 SP
  - Acceptance:
    - [ ] docker-compose.yml with Postgres 16 + Redis 7
    - [ ] Drizzle config + initial schema.ts (just users + workspaces)
    - [ ] `drizzle-kit generate` works
    - [ ] Migration applied
    - [ ] Can connect from app

Story PO-005: NextAuth v5 with credentials
  - Effort: 3 SP
  - Acceptance:
    - [ ] NextAuth installed
    - [ ] Credentials provider (email + bcrypt password)
    - [ ] Login/register pages
    - [ ] Session persists across reload
    - [ ] Protected route example

Story PO-006: tRPC setup + first router
  - Effort: 2 SP
  - Acceptance:
    - [ ] tRPC v11 installed
    - [ ] Sample router with public + protected procedure
    - [ ] Client wrapper with TanStack Query
    - [ ] First useQuery hook in UI

Story PO-007: CI pipeline
  - Effort: 2 SP
  - Acceptance:
    - [ ] GitHub Actions: lint + type-check on PR
    - [ ] CI runs Vitest tests
    - [ ] Branch protection: main requires green CI

Total SP: 14
Sprint Goal: "Bootable Next.js + Postgres + Auth + tRPC stack"
```

---

## What "Done" Looks Like at Phase 1 End

Visit `https://projectos-staging.yourdomain.com`:
1. Login as founder
2. Click "ViPLC" project (auto-imported from `~/viplc/`)
3. See dashboard with current sprint, KPIs, risks
4. Click `#tech-architecture` channel — send message, @mention CTO Agent
5. CTO Agent responds within 5 seconds (streaming)
6. Open `docs/decisions/ADR-012` document — edit + save
7. Decision auto-syncs to Decisions Log
8. Approve as Founder
9. See SPI/CPI charts in Analytics
10. Generate weekly status report — PDF downloads

If all 10 work smoothly → Phase 1 complete.
