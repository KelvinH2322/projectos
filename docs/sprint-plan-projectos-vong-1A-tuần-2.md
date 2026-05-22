# Sprint Plan — ProjectOS Vòng 1A Tuần 2

**Sprint ID:** vong-1A-tuần-2
**Sprint Goal:** Governance Engine operational — 5 rules evaluating real project state, runner orchestrates per 5min, notifications publish with idempotency.
**Duration:** 7 days
**Project Level:** 4 (Enterprise)
**Agent:** Scrum Master (BMAD)
**Source spec:** `docs/spec-v2/04-GOVERNANCE-ENGINE.md` + `docs/spec-v2/09-ROADMAP.md` §Tuần 2

---

## Sprint Inventory

- **Epic:** Vòng 1A Engine + MCP Foundation
- **Stories:** 9
- **Estimated Total Points:** 26 SP
- **Capacity:** ~35 SP/week (1 developer + Claude Code) → leaves 9 SP buffer for bugs

---

## Stories

### STORY-V1A-T2-001: Rule Interface & shared types

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 2

**User Story:**
As a developer, I want a uniform `Rule` interface with typed inputs/outputs so that each governance rule is a pure function and unit-testable without a real DB.

**Acceptance Criteria:**
- [x] `src/lib/governance/types.ts` exists with: `Rule`, `RuleResult`, `Violation`, `RuleContext`
- [x] `RuleContext` is dependency-injectable (queries are passed in, not imported)
- [x] All 5 rules can implement the interface
- [x] Type check clean

---

### STORY-V1A-T2-002: Rule 1 — Phase Gate (PMP)

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 4
**Theoretical reference:** PMBoK 6th Ed §4.4.3.5 — Phase Gate Reviews

**User Story:**
As a project manager, I want phase transitions blocked when deliverables are incomplete, so that we don't ship under-baked phases.

**Acceptance Criteria:**
- [ ] `src/lib/governance/rules/phase-gate.ts` implements `Rule`
- [ ] Reads phases with status='transitioning' and validates `deliverable_criteria`
- [ ] Returns violations with missing deliverables listed
- [ ] Unit tests cover: no transition / all done / missing tasks / missing decisions / coverage below threshold (≥10 cases)

---

### STORY-V1A-T2-003: Rule 2 — WIP Limit (Lean)

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 3
**Theoretical reference:** Toyota Production System (Ohno), Kanban (Anderson)

**User Story:**
As a project manager, I want a violation when a participant exceeds WIP limit, so that flow throughput is maintained.

**Acceptance Criteria:**
- [ ] `src/lib/governance/rules/wip-limit.ts` implements `Rule`
- [ ] Supports default + per-role + per-participant limits from manifest
- [ ] Returns one violation per over-WIP participant
- [ ] Unit tests cover: no participants / all under / one over / custom per-role / custom per-participant

---

### STORY-V1A-T2-004: Rule 3 — Decision Latency (Drucker)

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 3
**Theoretical reference:** Drucker, *The Effective Executive* Ch.7

**User Story:**
As a project manager, I want pending decisions older than threshold escalated, so that no decision rots in backlog.

**Acceptance Criteria:**
- [ ] `src/lib/governance/rules/decision-latency.ts` implements `Rule`
- [ ] Computes severity ladder (warning → critical) from age + manifest config
- [ ] Returns one violation per stale decision
- [ ] Unit tests cover: fresh decisions / threshold edge / 14-day critical / accepted decisions skipped

---

### STORY-V1A-T2-005: Rule 4 — Output vs Activity (Drucker)

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 3
**Theoretical reference:** Drucker, *Managing for Results* §1

**User Story:**
As a project manager, I want a warning when there's lots of activity but no completed deliverables, so we don't confuse motion with progress.

**Acceptance Criteria:**
- [ ] `src/lib/governance/rules/output-vs-activity.ts` implements `Rule`
- [ ] Window: 7d (configurable); compares events count vs deliverable completions
- [ ] Suppress for projects < 7 days old
- [ ] Unit tests cover: no activity / activity + deliverables / activity + no deliverables / new project suppressed

---

### STORY-V1A-T2-006: Rule 5 — Lead Measure Health (4DX)

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 4
**Theoretical reference:** McChesney/Covey/Huling, *4 Disciplines of Execution* Discipline 2

**User Story:**
As a project manager, I want lead measures tracked and warnings when off-target or trending poorly, so I see problems before lag KPIs sink.

**Acceptance Criteria:**
- [ ] `src/lib/governance/rules/lead-measure.ts` implements `Rule`
- [ ] Reads phase's `lead_measures` declaration
- [ ] Separates "no data recorded" from "off target" (per audit fix)
- [ ] Detects trend: stable / increasing / decreasing on last 4 weeks
- [ ] Unit tests cover: no measures declared / declared no data / on target / off target / good trend / bad trend

---

### STORY-V1A-T2-007: Engine runner + reconciler

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 3

**User Story:**
As a developer, I want a single function `evaluateProject(projectId)` that runs all 5 rules and reconciles results with DB violations (new/existing/resolved), so the engine has one entry point.

**Acceptance Criteria:**
- [ ] `src/lib/governance/runner.ts` exports `evaluateProject(projectId, ctx)`
- [ ] `src/lib/governance/reconciler.ts` exports `reconcileViolations(projectId, ruleId, found)`
- [ ] Reconciler: insert new, update existing, mark resolved violations
- [ ] Unit tests on reconciler with mocked DB
- [ ] Interval scheduler stubbed (full cron in Tuần 3)

---

### STORY-V1A-T2-008: Notification publisher with idempotency

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 3
**Audit fix:** #5 (MCP notification idempotency)

**User Story:**
As an MCP agent, I want notifications de-duplicated and sequenced so I don't react to the same event twice.

**Acceptance Criteria:**
- [ ] `src/lib/realtime/publisher.ts` exports `publish(event)`
- [ ] In-memory dedup (60s window) — Redis upgrade in Vòng 1B
- [ ] Each notification has `seq`, `timestamp`, `idempotency_key`
- [ ] Unit tests: same key 10× → 1 publish; different keys → all publish; seq monotonic

---

### STORY-V1A-T2-009: Verify + commit

**Epic:** Vòng 1A Engine
**Priority:** Must Have
**Story Points:** 1

**Acceptance Criteria:**
- [ ] `npx tsc --noEmit` clean
- [ ] `npx vitest run` all pass (target: ≥40 tests)
- [ ] `npm run build` succeeds
- [ ] Commit message follows convention: `feat(vong-1A): Tuần 2 — governance engine`

---

## Definition of Done (per BMAD)

- [ ] All acceptance criteria checked
- [ ] Unit tests with ≥80% coverage on new code
- [ ] No TypeScript errors
- [ ] Code reviewed (self-review via ECC code-reviewer agent if time)
- [ ] CLAUDE.md updated if architecture changed

---

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| Rule evaluation needs real DB queries | High | Medium | Use dependency injection — pass `RuleContext` with query fns. Tests use fake data. |
| Lead Measure rule has high false-positive rate | Medium | Low | Explicit `no_data` status separate from `off_target` (audit fix) |
| Notification idempotency without Redis | Low | Low | In-memory Map for V1; document migration to Redis in V1B |
| Spec drift from manifest schema | Low | Medium | Reuse `Manifest` type from `src/lib/manifest/schema.ts` |

---

## Velocity Plan

| Day | Stories | Expected SP |
|-----|---------|-------------|
| 1 | T2-001, T2-002 (start) | 4 |
| 2 | T2-002 finish, T2-003 | 5 |
| 3 | T2-004, T2-005 | 6 |
| 4 | T2-006 | 4 |
| 5 | T2-007 | 3 |
| 6 | T2-008 | 3 |
| 7 | T2-009 + buffer | 1 |
| **Total** | **9 stories** | **26 SP** |

---

## Next Sprint Preview (Tuần 3)

**Theme:** MCP Server + Auth

Per `docs/spec-v2/09-ROADMAP.md` §Tuần 3:
- @modelcontextprotocol/sdk installed
- stdio + Streamable HTTP transports
- 12 tools registered
- API key authentication
- Test with MCP Inspector + Claude Desktop
