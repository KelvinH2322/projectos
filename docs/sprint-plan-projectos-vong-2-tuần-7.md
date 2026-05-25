# Sprint Plan — ProjectOS Vòng 2 Tuần 7

**Sprint ID:** vong-2-tuần-7
**Sprint Goal:** Multi-project plumbing operational. Founder can switch between projects, see a portfolio dashboard, and the data layer is adapter-ready for Postgres binding.
**Source spec:** `docs/spec-v2/10-MULTI-PROJECT-MODEL.md` + `09-ROADMAP.md` §Vòng 2

## Sprint Inventory

- **Epic:** Vòng 2 Multi-project + Custom roles
- **Stories:** 7
- **Estimated Total Points:** 17 SP

## Stories

### T7-001: Workspace + multi-project model (3 SP)
- Extend `InMemoryProjectStore` to host multiple projects
- Add Workspace concept (top-level container)
- Seed: 1 workspace, 3 projects (ViPLC + 2 other examples)

### T7-002: Project switcher in app header (2 SP)
- `src/components/AppHeader.tsx` with project dropdown
- Lists projects via store
- ⌘P keyboard shortcut hint

### T7-003: Portfolio dashboard (4 SP)
- `/portfolio` route — cross-project KPI overview
- For each project: name, phase, top KPIs, risk count
- Aggregate stats: total budget, runway, active projects

### T7-004: Drizzle ProjectStore adapter (3 SP)
- `src/lib/project/drizzle-store.ts` — implements `ProjectStore` using Drizzle queries
- All methods sketched (no runtime test without DB)
- Document the wire-up needed at Vòng 2 Tuần 9

### T7-005: Workspace management UI (2 SP)
- `/workspace/settings` — workspace name, members, project list
- Simple read-only view for now

### T7-006: Resource utilization (2 SP)
- Portfolio sub-page showing founder time allocation + agent cost across projects
- Aggregates from each project's stats

### T7-007: Verify + commit (1 SP)

## Deferred

- Real Postgres test (Drizzle queries written but untested — Vòng 2 Tuần 9 wires)
- Workspace creation/deletion (V2 needs admin UI)
- Member invite by email (deferred to Tuần 9)
