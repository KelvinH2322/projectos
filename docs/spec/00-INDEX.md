# ProjectOS — Master Index

**Spec version:** 0.1
**Status:** Design complete, ready to fork & implement
**Total docs:** 16 + 3 example templates

---

## Reading Paths by Role

### 🎯 If you're the Founder (skim everything)

1. README.md (5 min)
2. 01-VISION.md (10 min)
3. 02-ARCHITECTURE.md (15 min)
4. 06-UI-DESIGN.md (15 min, look at mockups)
5. 14-ROADMAP.md (10 min)
6. 15-FORK-GUIDE.md (5 min)

→ Total: ~1 hour to understand the entire product

### 💻 If you're the Implementing Engineer (read in order)

1. README.md
2. 02-ARCHITECTURE.md
3. 03-TECH-STACK.md
4. 04-DATABASE-SCHEMA.md
5. 05-API-DESIGN.md
6. 07-AI-INTEGRATION.md
7. 08-FILE-SYNC.md
8. 12-DEPLOYMENT.md
9. 15-FORK-GUIDE.md

→ Then start coding from Sprint 1 in 14-ROADMAP.md

### 🎨 If you're the Designer

1. 01-VISION.md
2. 06-UI-DESIGN.md (deep dive)
3. 09-TEMPLATES-SPEC.md
4. 10-MULTI-PROJECT-MODEL.md

### 🔐 If you're the Security/DevOps

1. 02-ARCHITECTURE.md
2. 11-AUTH-SECURITY.md
3. 12-DEPLOYMENT.md
4. 08-FILE-SYNC.md (file access concerns)

---

## Document Status Tracker

| # | Document | Status | LOC | Last Updated |
|---|----------|--------|-----|--------------|
| - | README.md | ✅ Complete | ~150 | Day 1 |
| 00 | INDEX.md | ✅ Complete | This file | Day 1 |
| 01 | VISION.md | ✅ Complete | ~200 | Day 1 |
| 02 | ARCHITECTURE.md | ✅ Complete | ~400 | Day 1 |
| 03 | TECH-STACK.md | ✅ Complete | ~250 | Day 1 |
| 04 | DATABASE-SCHEMA.md | ✅ Complete | ~500 | Day 1 |
| 05 | API-DESIGN.md | ✅ Complete | ~400 | Day 1 |
| 06 | UI-DESIGN.md | ✅ Complete | ~600 | Day 1 |
| 07 | AI-INTEGRATION.md | ✅ Complete | ~400 | Day 1 |
| 08 | FILE-SYNC.md | ✅ Complete | ~300 | Day 1 |
| 09 | TEMPLATES-SPEC.md | ✅ Complete | ~250 | Day 1 |
| 10 | MULTI-PROJECT-MODEL.md | ✅ Complete | ~200 | Day 1 |
| 11 | AUTH-SECURITY.md | ✅ Complete | ~250 | Day 1 |
| 12 | DEPLOYMENT.md | ✅ Complete | ~300 | Day 1 |
| 13 | MIGRATION-TO-TAURI.md | ✅ Complete | ~200 | Day 1 |
| 14 | ROADMAP.md | ✅ Complete | ~400 | Day 1 |
| 15 | FORK-GUIDE.md | ✅ Complete | ~250 | Day 1 |
| - | examples/*.json | ✅ Complete | 3 files | Day 1 |

---

## Key Concepts Reference

| Concept | Doc | Brief |
|---------|-----|-------|
| **Workspace** | 10 | Top-level container (e.g., "My Ventures") |
| **Project** | 10 | A single venture (e.g., "ViPLC") |
| **Channel** | 05, 06 | Slack-like topic-based chat room |
| **Document** | 06, 08 | Markdown file synced from project folder |
| **Decision (ADR)** | 06 | Structured decision record with approvals |
| **Sprint** | 06 | 2-week iteration with stories |
| **Story** | 06 | Backlog item with RICE score |
| **Risk** | 06 | Identified threat with mitigation |
| **KPI Metric** | 06 | Time-series metric (SPI, CPI, etc.) |
| **Executive Council** | 07 | 5 AI agents (CTO/CPO/CQO/CFO/PMO) |
| **Council Session** | 07 | Multi-agent meeting with transcript |
| **Template** | 09 | Reusable project config |
| **File Sync** | 08 | Bidirectional sync with project folder |

---

## Architecture in One Picture

```
   Browser / Desktop
        ↓
   Next.js Frontend
        ↓
   tRPC API + SSE
        ↓
   Next.js Backend
        ↓
   PostgreSQL ← → Redis (cache/pub-sub)
        ↓
   File watcher (chokidar)
        ↓
   Project Folders (e.g., ~/viplc/)
```

---

## Technology Choices in One Picture

```
┌─────────────────────────────────────────────────────────┐
│ Next.js 15 │ shadcn/ui │ Tremor │ TanStack Query │ Zustand│
├─────────────────────────────────────────────────────────┤
│         tRPC + Zod          │      SSE + Redis Pub/Sub    │
├─────────────────────────────────────────────────────────┤
│   PostgreSQL 16 + Drizzle ORM   │   Anthropic SDK + AI SDK│
├─────────────────────────────────────────────────────────┤
│  NextAuth v5  │  Postgres FTS  │  chokidar  │  simple-git│
├─────────────────────────────────────────────────────────┤
│      Docker Compose       │      Tauri (Phase 2 wrap)    │
└─────────────────────────────────────────────────────────┘
```

---

## Module → Document Mapping

| UI Module (in 06-UI-DESIGN) | Backend (in 05-API) | Database (in 04) |
|------------------------------|---------------------|------------------|
| Project Hub | projectsRouter | projects, sprints |
| Communication | channelsRouter, messagesRouter | channels, messages, FTS |
| Document Center | documentsRouter | documents, FTS |
| Decision Log | decisionsRouter | decisions, approvals |
| AI Executive Council | agentsRouter, councilRouter | agent_invocations, council_sessions |
| Analytics & Reports | metricsRouter, reportsRouter | kpi_metrics |
| Portfolio | portfolioRouter | workspaces, projects |

---

## Next Steps

1. **Founder reviews this spec** (1 hour, Reading Path: Founder above)
2. **Decide**: Fork now (start building) OR wait for ViPLC v1
3. **If forking**: Follow `15-FORK-GUIDE.md`
4. **If waiting**: Schedule re-review when ViPLC ships (Month 18)
