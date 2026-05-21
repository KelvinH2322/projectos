# 04 — Governance Engine (5 Rules)

## Vai trò của Engine

Engine là **trái tim lý thuyết** của ProjectOS. Khác biệt cốt lõi với Slack/Linear/Notion: app **không trung tính**. Engine có quan điểm về cách project nên vận hành, phát hiện vi phạm, và publish event để participants (humans + agents) phản ứng.

5 luật mỗi cái có nguồn lý thuyết kinh điển:

| # | Rule | Lý thuyết | Mục đích |
|---|---|---|---|
| 1 | Phase Gate | PMP (PMBoK 6th Ed §4.4.3.5) | Không qua phase nếu thiếu deliverable |
| 2 | WIP Limit | Lean (Toyota Production System, Kanban) | Giới hạn task in-progress để giảm context switch |
| 3 | Decision Latency | Drucker, "The Effective Executive" Ch.7 | Decision chần chừ = decision tệ |
| 4 | Output vs Activity | Drucker, "Managing for Results" §1 | Bận rộn ≠ kết quả |
| 5 | Lead Measure Health | Covey, "4 Disciplines of Execution" Ch.2 | Lead beats lag |

---

## Engine Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  RULE EVALUATOR (background worker, runs every 5 min)        │
│  ──────────────────────────────────────────────────────────  │
│                                                                │
│  for each project P:                                          │
│    for each rule R in [phase_gate, wip, decision_latency,     │
│                       output_activity, lead_measure]:         │
│      result = R.evaluate(P)                                   │
│      if result.violations.length > 0:                         │
│        for each v in result.violations:                       │
│          if not already_active(P, R, v.key):                  │
│            create_violation_event(P, R, v)                    │
│            publish_mcp_notification(P, R, v)                  │
│        for each existing active violation:                    │
│          if not in result.violations:                         │
│            mark_resolved(existing)                            │
└──────────────────────────────────────────────────────────────┘
              │
              ├─► writes to events table (type='rule_violation')
              ├─► writes to violations table (current active set)
              ├─► sends MCP notification to subscribed agents
              └─► sets dashboard badges via Web UI poll
```

Implementation: Node.js worker process running side-by-side with Next.js.

```typescript
// src/worker/governance/runner.ts
import { rules } from './rules';

const INTERVAL_MS = 5 * 60 * 1000;

export async function startGovernanceWorker() {
  setInterval(async () => {
    const projects = await getActiveProjects();
    for (const project of projects) {
      for (const rule of rules) {
        try {
          const result = await rule.evaluate(project.id);
          await reconcileViolations(project.id, rule.id, result);
        } catch (err) {
          logger.error({ rule: rule.id, project: project.id, err });
        }
      }
    }
  }, INTERVAL_MS);
}
```

---

## Rule Interface (uniform)

```typescript
// src/lib/governance/types.ts
export interface Rule {
  id: string;                       // 'phase_gate'
  name: string;                     // 'Phase Gate (PMP)'
  description: string;
  theoreticalReference: string;     // 'PMBoK 6th Ed §4.4.3.5'
  severity: 'info' | 'warning' | 'critical';
  evaluate(projectId: string): Promise<RuleResult>;
}

export interface RuleResult {
  ruleId: string;
  evaluatedAt: Date;
  violations: Violation[];
}

export interface Violation {
  key: string;             // unique per (rule, project, target) — used for dedupe
  target: {                // who/what is violating
    type: 'project' | 'participant' | 'task' | 'phase' | 'decision';
    id: string;
  };
  message: string;          // human-readable
  context: Record<string, unknown>;
  suggestedActions?: string[];
}
```

Each rule returns a snapshot of current violations. Engine reconciles
(new = create violation, missing = mark resolved). Avoids notification spam.

---

## Rule 1: Phase Gate (PMP)

**Mục đích**: Không cho project chuyển từ phase A → phase B nếu thiếu deliverables của phase A.

**Theoretical reference**: PMBoK 6th Ed §4.4.3.5 — Phase Gate Reviews.

**Input data**:
- `project_phases` table: declared phases with `deliverable_criteria` (JSONB)
- `tasks` table: tasks with `phase_id` + `is_deliverable=true` + `status='done'`
- `decisions` table: decisions with `phase_id` + `status='accepted'` (for sign-off ADRs)

**Evaluator logic**:

```typescript
async evaluate(projectId: string): Promise<RuleResult> {
  const phases = await getProjectPhases(projectId);
  const violations: Violation[] = [];

  for (const phase of phases.filter(p => p.status === 'active' || p.status === 'transitioning')) {
    if (phase.status !== 'transitioning') continue;

    const criteria = phase.deliverableCriteria;
    // criteria example:
    // { required_task_tags: ['mvp', 'pilot'], required_decisions: ['ADR-12'], coverage_min: 80 }

    const missing: string[] = [];

    // Check required tasks
    if (criteria.required_task_tags) {
      const tasks = await getTasksByTags(projectId, phase.id, criteria.required_task_tags);
      const incompleteTasks = tasks.filter(t => t.status !== 'done' && t.isDeliverable);
      if (incompleteTasks.length > 0) {
        missing.push(`${incompleteTasks.length} deliverable tasks not done: ${incompleteTasks.map(t => t.title).join(', ')}`);
      }
    }

    // Check required decisions accepted
    if (criteria.required_decisions) {
      const decisions = await getDecisionsByAdrNumbers(projectId, criteria.required_decisions);
      const notAccepted = decisions.filter(d => d.status !== 'accepted');
      if (notAccepted.length > 0) {
        missing.push(`Decisions not accepted: ${notAccepted.map(d => `ADR-${d.adrNumber}`).join(', ')}`);
      }
    }

    // Check KPI thresholds (e.g., coverage)
    if (criteria.coverage_min) {
      const latest = await getLatestKPI(projectId, 'test_coverage');
      if (!latest || latest.value < criteria.coverage_min) {
        missing.push(`test_coverage ${latest?.value ?? 'n/a'} < ${criteria.coverage_min}`);
      }
    }

    if (missing.length > 0) {
      violations.push({
        key: `phase_gate:${phase.id}:${phase.targetPhaseId}`,
        target: { type: 'phase', id: phase.id },
        message: `Cannot transition from ${phase.name} to ${phase.targetPhaseName}`,
        context: { missing, phase: phase.id, target: phase.targetPhaseId },
        suggestedActions: [
          'Complete missing deliverables',
          'Get pending decisions approved',
          'If exception needed, project admin can override with reason',
        ],
      });
    }
  }

  return { ruleId: 'phase_gate', evaluatedAt: new Date(), violations };
}
```

**False positive risks**:
- Phase boundaries unclear in manifest → admin must declare explicitly
- "Required decisions" might not exist yet → engine skips, no violation

**Testability**: Pure function given project state. Unit test with mock data.

---

## Rule 2: WIP Limit (Lean)

**Mục đích**: Giới hạn số task `in_progress` cho mỗi participant. Quá → cảnh báo. Default 3, có thể override per role/per participant trong manifest.

**Theoretical reference**: Toyota Production System (Taiichi Ohno), Kanban method (David Anderson).

**Input data**:
- `tasks` table: `WHERE status='in_progress' GROUP BY participant_id`
- `manifest.yaml`: `wip_limits` config

**Manifest config**:
```yaml
governance:
  wip_limits:
    default: 3
    by_role:
      admin: 5
      member: 3
      pmo_advisor: 1  # advisor không nên nhiều task
    by_participant:
      "khoah": 5       # founder có thể nhiều hơn
```

**Evaluator logic**:

```typescript
async evaluate(projectId: string): Promise<RuleResult> {
  const wipConfig = await getWipConfig(projectId);
  const participants = await getProjectParticipants(projectId);
  const violations: Violation[] = [];

  for (const p of participants) {
    const inProgressCount = await db
      .select({ count: count() })
      .from(tasks)
      .where(
        and(
          eq(tasks.projectId, projectId),
          eq(tasks.participantId, p.id),
          eq(tasks.status, 'in_progress')
        )
      );

    const limit =
      wipConfig.byParticipant[p.id] ??
      wipConfig.byRole[p.role] ??
      wipConfig.default;

    if (inProgressCount > limit) {
      violations.push({
        key: `wip:${p.id}`,
        target: { type: 'participant', id: p.id },
        message: `${p.name} has ${inProgressCount} tasks in_progress (limit ${limit})`,
        context: { participantId: p.id, count: inProgressCount, limit },
        suggestedActions: [
          `Complete or pause ${inProgressCount - limit} task(s)`,
          'Re-assign tasks to underutilized participants',
          'If genuinely needed, raise WIP limit in manifest with rationale',
        ],
      });
    }
  }

  return { ruleId: 'wip_limit', evaluatedAt: new Date(), violations };
}
```

**False positive risks**: Low. Count is exact. Limit is from config.

**Testability**: High. Mock tasks table, run, verify.

---

## Rule 3: Decision Latency (Drucker)

**Mục đích**: Decision proposed mà 7 ngày không có quyết định → escalate. Per Drucker: "A decision not made within the right time-window is itself a decision — and usually the wrong one."

**Theoretical reference**: Drucker, "The Effective Executive" (1967), Ch.7.

**Input data**:
- `decisions` table: `WHERE status='proposed' AND created_at < now() - interval '7 days'`

**Manifest config**:
```yaml
governance:
  decision_latency:
    threshold_days: 7
    severity_after_days:
      - { days: 7, severity: warning }
      - { days: 14, severity: critical }
    escalate_to: [admin, sponsor]  # roles or participant_ids
```

**Evaluator logic**:

```typescript
async evaluate(projectId: string): Promise<RuleResult> {
  const config = await getDecisionLatencyConfig(projectId);
  const now = Date.now();
  const pendingDecisions = await db.query.decisions.findMany({
    where: and(
      eq(decisions.projectId, projectId),
      eq(decisions.status, 'proposed')
    ),
  });

  const violations: Violation[] = [];

  for (const d of pendingDecisions) {
    const ageDays = (now - d.createdAt.getTime()) / 86400000;

    if (ageDays < config.thresholdDays) continue;

    // Determine severity from age
    let severity: 'warning' | 'critical' = 'warning';
    for (const level of config.severityAfterDays.toReversed()) {
      if (ageDays >= level.days) {
        severity = level.severity;
        break;
      }
    }

    violations.push({
      key: `decision_latency:${d.id}`,
      target: { type: 'decision', id: d.id },
      message: `ADR-${d.adrNumber} "${d.title}" pending ${Math.floor(ageDays)} days`,
      context: {
        decisionId: d.id,
        adrNumber: d.adrNumber,
        ageDays,
        proposedBy: d.proposedBy,
        escalateTo: config.escalateTo,
        severity,
      },
      suggestedActions: [
        'Schedule decision meeting',
        'Reject the decision with reason',
        'Break into smaller decisions if too complex',
        'Defer with explicit reason and target date',
      ],
    });
  }

  return { ruleId: 'decision_latency', evaluatedAt: new Date(), violations };
}
```

**Testability**: Mock decisions with various ages, verify severity calc.

---

## Rule 4: Output vs Activity (Drucker)

**Mục đích**: Mỗi tuần phải có ≥1 event type='deliverable_completed' OR task completed với `is_deliverable=true`. Nếu chỉ có message + edit + task started (không hoàn thành deliverable) → cảnh báo "active without progress".

**Theoretical reference**: Drucker, "Managing for Results" (1964): "The first task of management is to define what results are."

**Input data**:
- `events` table: filter by week
- `tasks` table: completed with `is_deliverable=true` in last week

**Manifest config**:
```yaml
governance:
  output_activity:
    window: "7d"            # rolling window
    min_deliverables: 1
    week_starts: "monday"   # for fixed-week mode (alternative)
    timezone: "Asia/Ho_Chi_Minh"
```

**Evaluator logic**:

```typescript
async evaluate(projectId: string): Promise<RuleResult> {
  const config = await getOutputActivityConfig(projectId);
  const window = parseWindow(config.window); // 7 days
  const since = new Date(Date.now() - window);

  const completedDeliverables = await db.query.tasks.findMany({
    where: and(
      eq(tasks.projectId, projectId),
      eq(tasks.isDeliverable, true),
      eq(tasks.status, 'done'),
      gte(tasks.completedAt, since),
    ),
  });

  const activityCount = await db
    .select({ count: count() })
    .from(events)
    .where(
      and(
        eq(events.projectId, projectId),
        gte(events.createdAt, since),
      )
    );

  if (
    completedDeliverables.length < config.minDeliverables &&
    activityCount > 50  // there IS activity but no deliverables
  ) {
    return {
      ruleId: 'output_activity',
      evaluatedAt: new Date(),
      violations: [{
        key: `output_activity:project:${projectId}`,
        target: { type: 'project', id: projectId },
        message: `${activityCount} activities in last 7 days but only ${completedDeliverables.length} deliverable(s) completed`,
        context: { activityCount, deliverableCount: completedDeliverables.length, windowDays: 7 },
        suggestedActions: [
          'Identify in-flight deliverables, push to completion',
          'If activities are necessary infrastructure work, mark as deliverables explicitly',
          'Review WIP — too many in-progress prevents completion (likely linked to Rule 2)',
        ],
      }],
    };
  }

  return { ruleId: 'output_activity', evaluatedAt: new Date(), violations: [] };
}
```

**False positive risks**:
- "Activities are themselves deliverables" → admin defines deliverable criteria
- New project just starting → first week has no deliverables; suppress for projects < 7 days old

---

## Rule 5: Lead Measure Health (4DX)

**Mục đích**: Mỗi phase declare 1+ lead measure (causes outcomes). Engine track lead measure values. Lead measure declining → warning trước khi lag measure (outcome KPI) sập.

**Theoretical reference**: McChesney/Covey/Huling, "4 Disciplines of Execution" (2012), Discipline 2.

**Input data**:
- `manifest.yaml`: lead measures declared per phase
- `kpi_measurements` table: time-series values

**Manifest config**:
```yaml
phases:
  - name: design
    lead_measures:
      - { name: design_reviews_per_week, target: ">=3", trend: "stable_or_increasing" }
      - { name: open_design_questions, target: "<10", trend: "decreasing" }
  - name: implementation
    lead_measures:
      - { name: test_coverage, target: ">=80", trend: "stable_or_increasing" }
      - { name: code_review_turnaround_hours, target: "<=24" }
```

**Evaluator logic**:

```typescript
async evaluate(projectId: string): Promise<RuleResult> {
  const currentPhase = await getActivePhase(projectId);
  if (!currentPhase) return emptyResult();

  const leadMeasures = currentPhase.leadMeasures;
  const violations: Violation[] = [];

  for (const lm of leadMeasures) {
    // Get last 4 weeks of values
    const series = await getKPISeries(projectId, lm.name, 28);

    if (series.length === 0) {
      // Lead measure declared but never recorded
      violations.push({
        key: `lead_measure:${currentPhase.id}:${lm.name}:missing_data`,
        target: { type: 'phase', id: currentPhase.id },
        message: `Lead measure "${lm.name}" declared but no data recorded`,
        context: { phase: currentPhase.name, leadMeasure: lm.name },
        suggestedActions: [
          `Set up measurement collection for ${lm.name}`,
          'Manual: post measurement via post_message or record_measurement tool',
          'Automated: connect a script/agent that periodically records this metric',
        ],
      });
      continue;
    }

    // Check target threshold
    if (lm.target) {
      const latest = series[series.length - 1];
      if (!matchesTarget(latest.value, lm.target)) {
        violations.push({
          key: `lead_measure:${currentPhase.id}:${lm.name}:off_target`,
          target: { type: 'phase', id: currentPhase.id },
          message: `Lead measure "${lm.name}" = ${latest.value}, target ${lm.target}`,
          context: { phase: currentPhase.name, leadMeasure: lm.name, current: latest.value, target: lm.target },
        });
      }
    }

    // Check trend
    if (lm.trend && series.length >= 4) {
      const trend = computeTrend(series);
      if (!isAcceptableTrend(trend, lm.trend)) {
        violations.push({
          key: `lead_measure:${currentPhase.id}:${lm.name}:bad_trend`,
          target: { type: 'phase', id: currentPhase.id },
          message: `Lead measure "${lm.name}" trend "${trend}" (expected "${lm.trend}")`,
          context: { phase: currentPhase.name, leadMeasure: lm.name, trend, expected: lm.trend },
        });
      }
    }
  }

  return { ruleId: 'lead_measure', evaluatedAt: new Date(), violations };
}
```

**Trend math** (simple):
```typescript
function computeTrend(series: KPI[]): 'increasing' | 'decreasing' | 'stable' {
  // Linear regression slope on series[*].value vs time
  // If |slope| < 5% of mean → stable
  // If slope > 0 → increasing
  // If slope < 0 → decreasing
}
```

---

## Acknowledgments (snooze with reason)

Sometimes violations are knowingly accepted. UI lets human admin or PMO Advisor snooze:

```sql
CREATE TABLE rule_acknowledgments (
  id            uuid PRIMARY KEY,
  violation_id  uuid REFERENCES events(id),
  ack_by        uuid REFERENCES participants(id),
  reason        text NOT NULL,
  snooze_until  timestamptz NOT NULL,
  created_at    timestamptz DEFAULT now()
);
```

Engine reconciles: if `snooze_until > now()`, don't re-publish notification.
Web UI shows snoozed violations dimmed with reason.

---

## Engine performance & deadlock

- Each rule evaluation is independent → run sequentially per project
- One project blocked (slow DB) doesn't block others → parallelize across projects with `Promise.all`
- 5 phút cycle is generous → even 100 projects × 5 rules × 100ms = 50 seconds (well within window)
- Use Postgres advisory locks to prevent two workers double-evaluating same project

```typescript
// pseudo
await db.execute(sql`SELECT pg_try_advisory_lock(${hashOf(projectId)})`);
try {
  await runAllRules(projectId);
} finally {
  await db.execute(sql`SELECT pg_advisory_unlock(${hashOf(projectId)})`);
}
```

---

## Engine testability

Each rule = pure function `(projectState) → violations[]`.

Test plan:
```
tests/governance/
├── phase-gate.test.ts
│   ├── "no transitioning phase → no violations"
│   ├── "transitioning, all deliverables done → no violation"
│   ├── "transitioning, missing task deliverable → violation"
│   ├── "transitioning, pending required decision → violation"
│   ├── "transitioning, coverage below threshold → violation"
│   └── "multiple missing items → single violation with merged context"
├── wip-limit.test.ts
│   ├── "no participants → no violations"
│   ├── "all under limit → no violations"
│   ├── "one over → one violation"
│   ├── "custom limit per role → applies"
│   └── "snoozed → not in violations"
... (5 files)
```

Test fixtures: small SQLite in-memory DB seeded per test. Fast (<1s/suite).

---

## Notification pipeline

When violation created:

```typescript
async function createViolation(v: Violation) {
  // 1. Write to events table
  const event = await db.insert(events).values({
    projectId: v.projectId,
    type: 'rule_violation',
    actorId: 'system',
    payload: v,
  }).returning();

  // 2. Write to violations table (current active)
  await db.insert(violations).values({
    eventId: event.id,
    ruleId: v.ruleId,
    key: v.key,
    severity: v.severity,
    status: 'active',
  });

  // 3. Notify subscribed MCP clients
  await mcpServer.notify('resources/updated', {
    uri: `projectos://projects/${v.projectId}/violations`,
  });

  // 4. Update Web UI poll cache (cleared)
  await invalidateProjectCache(v.projectId);
}
```

---

## Per-rule cost (run-time)

| Rule | Query cost | Frequency | Notes |
|---|---|---|---|
| Phase Gate | Medium | every 5min | reads 3-4 tables, ~10ms |
| WIP Limit | Low | every 5min | single GROUP BY query |
| Decision Latency | Low | every 5min | indexed scan on `decisions` |
| Output vs Activity | Medium | every 5min | 2 queries with date range |
| Lead Measure | Medium | every 5min | KPI time-series scan |

Total per project per cycle: ~50-100ms. 10 projects = 1 second. Negligible.

---

## Manifest config (governance section default)

If manifest.yaml lacks governance section, engine uses sane defaults:

```yaml
governance:
  enabled: true
  wip_limits:
    default: 3
  decision_latency:
    threshold_days: 7
  output_activity:
    window: 7d
    min_deliverables: 1
  evaluator:
    interval_minutes: 5
    suppress_in_first_days: 7  # don't fire for new projects
```

Admin can disable individual rules:
```yaml
governance:
  disabled_rules: [lead_measure]  # turned off until lead measures defined
```

---

## Future rules (V2+)

- **Rule 6: Stakeholder Engagement (PMBoK §13)** — stakeholders unmessaged > 30d
- **Rule 7: Risk Aging (PMBoK §11)** — high risks unaddressed
- **Rule 8: Tech Debt Ratio (Lean)** — hours fixing bugs / hours building features
- **Rule 9: Communication Cadence (Drucker)** — silent participants
- **Rule 10: Sprint Health (Scrum)** — sprint completion %

Each follows same `Rule` interface. Plug-and-play.
