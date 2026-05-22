# Sprint Plan — ProjectOS Vòng 1B Tuần 5

**Sprint ID:** vong-1B-tuần-5
**Sprint Goal:** Project View shippable — Dashboard, Tasks (Kanban), Decisions log, Knowledge browser, Timeline, KPI charts. Founder can see project state in browser.
**Source spec:** `docs/spec-v2/07-UI-DESIGN.md` §Section 2

## Sprint Inventory

- **Epic:** Vòng 1B Web UI + Dogfood
- **Stories:** 9
- **Estimated Total Points:** 26 SP

## Stories

### T5-001: Project store + demo seed (4 SP)
- `src/lib/project/store.ts`: ProjectStore interface (tasks, decisions, violations, KPIs, phases)
- `InMemoryProjectStore`
- Demo seed with realistic ViPLC-like data

### T5-002: Dashboard page (3 SP)
- KPI snapshot tiles (5-6 metrics)
- Active violations list
- Phase progress bar
- Recent activity feed

### T5-003: Tasks Kanban (4 SP)
- 4 columns: Todo / In Progress / Review / Done
- Task cards (title, assignee, tags)
- Status badge + WIP-limit warning

### T5-004: Decisions log + approval (4 SP)
- ADR list grouped by status
- ADR detail card (context, decision, alternatives, approvers)
- Approve/reject form action (humans only)

### T5-005: Knowledge browser (3 SP)
- File tree from demo data
- Markdown viewer with react-markdown
- Recent edits sidebar

### T5-006: Timeline / Gantt (3 SP)
- Phase bars per `project_phases`
- Status colors + deliverable markers
- Simple CSS/SVG (no chart lib needed)

### T5-007: KPI charts (3 SP)
- Recharts line/bar/gauge per KPI definition
- Time-series rendered with mock data

### T5-008: Project layout + tab nav (2 SP)
- `/p/[slug]/layout.tsx` with horizontal tab nav
- 5 tabs: Dashboard, Tasks, Decisions, Knowledge, KPIs, Timeline
- Active tab highlight

### T5-009: Verify + commit (1 SP)

## Deferred (intentional)
- Real Postgres binding (in-memory still)
- File system docs sync (chokidar wired but not connected to UI yet)
- Drag-drop on Kanban (form actions only V1)
- ADR approval persistence (in-memory cycle)
