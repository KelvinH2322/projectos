/**
 * Demo seed — ViPLC-like project for Tuần 5 UI development.
 *
 * Singleton across requests via `globalThis`.
 */

import { InMemoryProjectStore } from './store';
import type {
  Phase,
  Task,
  Decision,
  ActiveViolation,
  KpiPoint,
  KpiDef,
  DocNode,
  ActivityEvent,
} from './types';

declare global {
  // eslint-disable-next-line no-var
  var __projectos_project_store: InMemoryProjectStore | undefined;
}

const DEMO_PROJECT_ID = 'aa111111-bbbb-4ccc-9ddd-eeeeeeeeeeee';
const DEMO_SLUG = 'viplc';

function days(n: number): Date {
  return new Date(Date.now() - n * 86_400_000);
}

function makeStore(): InMemoryProjectStore {
  const store = new InMemoryProjectStore();

  const phases: Phase[] = [
    {
      id: 'phase-1',
      projectId: DEMO_PROJECT_ID,
      order: 1,
      name: 'R1: Foundation',
      status: 'completed',
      startedAt: days(90),
      completedAt: days(60),
    },
    {
      id: 'phase-2',
      projectId: DEMO_PROJECT_ID,
      order: 2,
      name: 'R2: Protocols Core',
      status: 'active',
      startedAt: days(58),
      completedAt: null,
      targetCompletion: days(-30),
    },
    {
      id: 'phase-3',
      projectId: DEMO_PROJECT_ID,
      order: 3,
      name: 'R3: Industrial Ethernet',
      status: 'planned',
      startedAt: null,
      completedAt: null,
    },
    {
      id: 'phase-4',
      projectId: DEMO_PROJECT_ID,
      order: 4,
      name: 'R4: Hardware + Pilots',
      status: 'planned',
      startedAt: null,
      completedAt: null,
    },
    {
      id: 'phase-5',
      projectId: DEMO_PROJECT_ID,
      order: 5,
      name: 'R5: Certifications + Launch',
      status: 'planned',
      startedAt: null,
      completedAt: null,
    },
  ];

  const tasks: Task[] = [
    {
      id: 't1', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-001',
      title: 'PREEMPT_RT kernel install + baseline', status: 'done',
      assigneeName: 'Khoa', phaseId: 'phase-1', tags: ['setup', 'rt-kernel'],
      isDeliverable: true, createdAt: days(85),
    },
    {
      id: 't2', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-002',
      title: 'Process Image kernel module', status: 'done',
      assigneeName: 'Khoa', phaseId: 'phase-1', tags: ['process-image'],
      isDeliverable: true, createdAt: days(75),
    },
    {
      id: 't3', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-042',
      title: 'SOEM integration spike', status: 'in_progress',
      assigneeName: 'Khoa', phaseId: 'phase-2', tags: ['protocol-core', 'ethercat'],
      isDeliverable: true, createdAt: days(8),
    },
    {
      id: 't4', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-043',
      title: 'OPC-UA server integration', status: 'in_progress',
      assigneeName: 'Khoa', phaseId: 'phase-2', tags: ['protocol-core'],
      isDeliverable: true, createdAt: days(6),
    },
    {
      id: 't5', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-051',
      title: 'Modbus TCP slave conformance', status: 'in_progress',
      assigneeName: 'Khoa', phaseId: 'phase-2', tags: ['protocol-core'],
      isDeliverable: true, createdAt: days(5),
    },
    {
      id: 't6', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-058',
      title: 'MQTT bridge for IIoT', status: 'in_progress',
      assigneeName: 'Khoa', phaseId: 'phase-2', tags: ['protocol-core'],
      isDeliverable: false, createdAt: days(3),
    },
    {
      id: 't7', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-039',
      title: 'PROFINET conformance class A', status: 'blocked',
      assigneeName: 'Khoa', phaseId: 'phase-2', tags: ['protocol-core'],
      isDeliverable: false, createdAt: days(10),
    },
    {
      id: 't8', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-061',
      title: 'Pre-EMC test at QUATEST 3', status: 'review',
      assigneeName: 'Khoa', phaseId: 'phase-2', tags: ['cert', 'emc'],
      isDeliverable: false, createdAt: days(2),
    },
    {
      id: 't9', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-072',
      title: 'Custom PCB v2 layout', status: 'todo',
      assigneeName: 'Khoa', phaseId: 'phase-4', tags: ['hardware'],
      isDeliverable: true, createdAt: days(1),
    },
    {
      id: 't10', projectId: DEMO_PROJECT_ID, taskKey: 'VPC-074',
      title: 'Datasheet draft for distributor', status: 'todo',
      assigneeName: 'Khoa', phaseId: 'phase-2', tags: ['marketing'],
      isDeliverable: false, createdAt: days(1),
    },
  ];

  const decisions: Decision[] = [
    {
      id: 'd1', projectId: DEMO_PROJECT_ID, adrNumber: 1,
      title: 'OS Choice: Debian + PREEMPT_RT',
      status: 'accepted',
      context: 'Need real-time guarantees ≤500µs.',
      decision: 'Use Debian Bookworm + PREEMPT_RT kernel 6.6 LTS.',
      rationale:
        '50K+ packages, free, RT proven <100µs. Soft-RT enough for V1; v1.5 adds AM243x for hard-RT.',
      alternatives: [
        {
          option: 'Debian + PREEMPT_RT (chosen)',
          pros: ['Free', 'Ecosystem', '<100µs RT'],
          cons: ['Soft-RT only'],
        },
        {
          option: 'FreeRTOS',
          pros: ['Hard-RT <10µs'],
          cons: ['No Linux ecosystem', 'Harder port'],
        },
      ],
      approvers: [
        { name: 'Khoa', type: 'human', vote: 'approve', comment: 'OK to start' },
      ],
      proposedBy: 'Khoa',
      createdAt: days(80),
    },
    {
      id: 'd12', projectId: DEMO_PROJECT_ID, adrNumber: 12,
      title: 'EtherCAT Master: SOEM vs IgH',
      status: 'proposed',
      context:
        'Need EtherCAT master implementation. Two FOSS options: SOEM (simpler, embedded) vs IgH (kernel module, better perf).',
      decision: 'Use SOEM (Simple Open EtherCAT Master).',
      rationale:
        'Simpler integration, MIT-compatible, runs in userspace which fits our RT cycle. IgH kernel module locks deployment.',
      alternatives: [
        {
          option: 'SOEM',
          pros: ['Simple', 'MIT', 'Userspace'],
          cons: ['Single-thread per master'],
        },
        {
          option: 'IgH EtherCAT',
          pros: ['Best performance'],
          cons: ['Kernel module', 'Complex deployment'],
        },
        {
          option: 'Acontis EC-Master',
          pros: ['Commercial support'],
          cons: ['$$$ license'],
        },
      ],
      approvers: [
        { name: 'CTO Agent', type: 'agent', vote: 'approve', comment: 'Simpler stack wins' },
        { name: 'CFO Agent', type: 'agent', vote: 'approve', comment: 'Budget OK, MIT license' },
        { name: 'Khoa', type: 'human', vote: 'pending' },
      ],
      proposedBy: 'CTO Agent',
      createdAt: days(8),
    },
    {
      id: 'd18', projectId: DEMO_PROJECT_ID, adrNumber: 18,
      title: 'Task Deferral for WIP Limit',
      status: 'proposed',
      context:
        'Khoa has 5 tasks in_progress, exceeding WIP limit of 3. Per Lean: limit WIP to maintain flow.',
      decision: 'Defer VPC-058 (MQTT) and VPC-074 (Datasheet) to next phase.',
      alternatives: [
        {
          option: 'Defer 2 tasks (chosen)',
          pros: ['Restores WIP limit', 'Focus on R2 deliverables'],
          cons: ['Delays MQTT by 1 sprint'],
        },
        {
          option: 'Re-assign to invited contributor',
          pros: ['No timeline impact'],
          cons: ['Knowledge transfer cost', 'No invited contributor yet'],
        },
      ],
      approvers: [
        { name: 'Khoa', type: 'human', vote: 'pending' },
      ],
      proposedBy: 'PMO Advisor',
      createdAt: new Date(),
    },
  ];

  const violations: ActiveViolation[] = [
    {
      id: 'v1', ruleId: 'wip_limit', severity: 'warning',
      message: 'Khoa has 5 tasks in_progress (limit: 3)',
      firstDetectedAt: days(0.05),
    },
    {
      id: 'v2', ruleId: 'decision_latency', severity: 'warning',
      message: 'ADR-12 pending 8 days (threshold: 7)',
      firstDetectedAt: days(1),
    },
  ];

  const kpiDefs: KpiDef[] = [
    { name: 'spi', label: 'Schedule Performance Index', unit: 'ratio', target: '>=0.9', chartType: 'line' },
    { name: 'cpi', label: 'Cost Performance Index', unit: 'ratio', target: '>=0.95', chartType: 'line' },
    { name: 'test_coverage', label: 'Test Coverage', unit: 'percent', target: '>=80', chartType: 'line' },
    { name: 'latency_p99', label: 'Latency p99', unit: 'µs', target: '<=500', chartType: 'line' },
    { name: 'open_p0_bugs', label: 'Open P0 Bugs', unit: 'count', target: '=0', chartType: 'bar' },
    { name: 'runway_months', label: 'Cash Runway', unit: 'months', target: '>=6', chartType: 'gauge' },
  ];

  function series(values: number[]): KpiPoint[] {
    return values.map((value, i) => ({
      metricName: '',
      value,
      timestamp: days(values.length - 1 - i),
    }));
  }

  const kpiSeries: Record<string, KpiPoint[]> = {
    spi: series([0.88, 0.90, 0.91, 0.93, 0.95]).map((p) => ({ ...p, metricName: 'spi' })),
    cpi: series([1.02, 1.04, 1.05, 1.05, 1.05]).map((p) => ({ ...p, metricName: 'cpi' })),
    test_coverage: series([72, 76, 80, 81, 82]).map((p) => ({ ...p, metricName: 'test_coverage', unit: 'percent' })),
    latency_p99: series([320, 280, 260, 250, 245]).map((p) => ({ ...p, metricName: 'latency_p99', unit: 'µs' })),
    open_p0_bugs: series([3, 2, 1, 0, 0]).map((p) => ({ ...p, metricName: 'open_p0_bugs' })),
    runway_months: series([13, 12.5, 12.2, 12.0, 12.0]).map((p) => ({ ...p, metricName: 'runway_months', unit: 'months' })),
  };

  const docs: DocNode[] = [
    {
      path: 'docs',
      kind: 'dir',
      children: [
        {
          path: 'docs/decisions',
          kind: 'dir',
          children: [
            { path: 'docs/decisions/ADR-001-os-choice.md', kind: 'file', title: 'ADR-001: OS Choice', lastModified: days(80) },
            { path: 'docs/decisions/ADR-012-ethercat-master.md', kind: 'file', title: 'ADR-012: EtherCAT Master', lastModified: days(8) },
            { path: 'docs/decisions/ADR-018-task-deferral.md', kind: 'file', title: 'ADR-018: Task Deferral', lastModified: new Date() },
          ],
        },
        {
          path: 'docs/pmo',
          kind: 'dir',
          children: [
            { path: 'docs/pmo/risk-register.md', kind: 'file', title: 'Risk Register', lastModified: days(5) },
            { path: 'docs/pmo/kpi-dashboard.md', kind: 'file', title: 'KPI Dashboard', lastModified: days(0.5) },
          ],
        },
      ],
    },
    {
      path: 'CLAUDE.md', kind: 'file', title: 'CLAUDE.md', lastModified: days(10),
    },
    {
      path: 'manifest.yaml', kind: 'file', title: 'manifest.yaml', lastModified: days(15),
    },
  ];

  const docContents: Record<string, { path: string; title: string; content: string; lastModified: Date }> = {
    'docs/decisions/ADR-012-ethercat-master.md': {
      path: 'docs/decisions/ADR-012-ethercat-master.md',
      title: 'ADR-012: EtherCAT Master',
      lastModified: days(8),
      content: `# ADR-012: EtherCAT Master — SOEM vs IgH

**Status:** 🟡 PROPOSED — pending approval for 8 days.

## Context

ViPLC needs an EtherCAT master implementation. Two FOSS options exist...

## Decision

Use **SOEM** (Simple Open EtherCAT Master) for V1A.

## Rationale

- MIT license — compatible with our stack
- Userspace runs inside our existing PREEMPT_RT cycle
- IgH kernel module would lock deployment to specific kernel versions

## Alternatives

| Option | Pros | Cons |
|---|---|---|
| SOEM ✅ | Simple, MIT, Userspace | Single-thread per master |
| IgH EtherCAT | Best performance | Kernel module, complex |
| Acontis EC-Master | Commercial support | $$$ license |
`,
    },
    'docs/pmo/kpi-dashboard.md': {
      path: 'docs/pmo/kpi-dashboard.md',
      title: 'KPI Dashboard',
      lastModified: days(0.5),
      content: `# KPI Dashboard — ViPLC

| KPI | Current | Target | Status |
|---|---|---|---|
| SPI | 0.95 | >=0.9 | 🟢 |
| CPI | 1.05 | >=0.95 | 🟢 |
| Test Coverage | 82% | >=80 | 🟢 |
| Latency p99 | 245µs | <=500 | 🟢 |
| Open P0 Bugs | 0 | =0 | 🟢 |
| Runway | 12 months | >=6 | 🟢 |

All indicators GREEN at Day 60.
`,
    },
    'CLAUDE.md': {
      path: 'CLAUDE.md',
      title: 'CLAUDE.md',
      lastModified: days(10),
      content: `# ViPLC — Persistent Context for Claude

Make-in-Vietnam industrial PLC...

## Non-Negotiables
1. Worst-case scan cycle latency < 500µs
2. ALL protocol code must be fuzz-tested before merge
3. NO heap allocation in RT path
`,
    },
  };

  const activity: ActivityEvent[] = [
    {
      id: 'a1',
      type: 'advice_posted',
      actorName: 'PMO Advisor',
      actorEmoji: '🤖',
      message: 'Posted advice on WIP violation — suggested deferring 2 tasks (ADR-18)',
      createdAt: days(0.02),
    },
    {
      id: 'a2',
      type: 'decision_proposed',
      actorName: 'PMO Advisor',
      actorEmoji: '🤖',
      message: 'Proposed ADR-18: Task Deferral for WIP Limit',
      createdAt: days(0.05),
    },
    {
      id: 'a3',
      type: 'rule_violation',
      actorName: 'System',
      actorEmoji: '⚙️',
      message: 'WIP Limit violation: Khoa has 5 tasks in_progress',
      createdAt: days(0.06),
    },
    {
      id: 'a4',
      type: 'task_completed',
      actorName: 'Khoa',
      actorEmoji: '👤',
      message: 'Completed VPC-002: Process Image kernel module',
      createdAt: days(2),
    },
    {
      id: 'a5',
      type: 'measurement',
      actorName: 'QA Reviewer',
      actorEmoji: '🤖',
      message: 'Recorded test_coverage = 82% (up from 81%)',
      createdAt: days(0.5),
    },
  ];

  const WORKSPACE_ID = 'ws-personal';
  store.__seedWorkspace({
    id: WORKSPACE_ID,
    slug: 'personal',
    name: 'Personal Ventures',
    description: "Khoa's solo + AI builder portfolio",
    iconEmoji: '🏠',
  });

  store.__seed({
    project: {
      id: DEMO_PROJECT_ID,
      workspaceId: WORKSPACE_ID,
      slug: DEMO_SLUG,
      name: 'ViPLC',
      description: 'Make-in-Vietnam Industrial PLC — replacing Mitsubishi FX / Siemens S7 / Omron CP',
      iconEmoji: '⚙️',
      colorHex: '#dc2626',
      status: 'active',
      startDate: days(90),
      endDate: undefined,
      currentPhaseId: 'phase-2',
    },
    phases,
    tasks,
    decisions,
    violations,
    kpiDefs,
    kpiSeries,
    docs,
    docContents: docContents as Record<string, import('./types').DocContent>,
    activity,
  });

  // ── Project 2: SmartFarm (smaller IoT) ─────────────────────────────
  seedSmartFarm(store, WORKSPACE_ID);
  // ── Project 3: EVCharger (archived) ────────────────────────────────
  seedEVCharger(store, WORKSPACE_ID);

  return store;
}

function seedSmartFarm(store: InMemoryProjectStore, workspaceId: string): void {
  const projId = 'pj-smartfarm-uuid';
  const phases: Phase[] = [
    {
      id: 'sf-p1', projectId: projId, order: 1, name: 'Sensor MVP',
      status: 'completed', startedAt: days(120), completedAt: days(90),
    },
    {
      id: 'sf-p2', projectId: projId, order: 2, name: 'Cloud Backend',
      status: 'active', startedAt: days(60), completedAt: null,
      targetCompletion: days(-30),
    },
    {
      id: 'sf-p3', projectId: projId, order: 3, name: 'Mobile App',
      status: 'planned', startedAt: null, completedAt: null,
    },
  ];

  const tasks: Task[] = [
    {
      id: 'sf-t1', projectId: projId, taskKey: 'SF-001',
      title: 'pH sensor calibration', status: 'done',
      assigneeName: 'Khoa', phaseId: 'sf-p1', tags: ['hardware'],
      isDeliverable: true, createdAt: days(110),
    },
    {
      id: 'sf-t2', projectId: projId, taskKey: 'SF-018',
      title: 'Pond data ingestion pipeline', status: 'in_progress',
      assigneeName: 'Khoa', phaseId: 'sf-p2', tags: ['backend'],
      isDeliverable: true, createdAt: days(20),
    },
    {
      id: 'sf-t3', projectId: projId, taskKey: 'SF-022',
      title: 'Cold-storage battery drain investigation', status: 'in_progress',
      assigneeName: 'Khoa', phaseId: 'sf-p2', tags: ['hardware', 'bug'],
      isDeliverable: false, createdAt: days(7),
    },
  ];

  const violations: ActiveViolation[] = [
    {
      id: 'sf-v1', ruleId: 'decision_latency', severity: 'critical',
      message: 'SF-ADR-04 (Sensor supplier choice) pending 22 days',
      firstDetectedAt: days(8),
    },
  ];

  const kpiDefs: KpiDef[] = [
    { name: 'spi', label: 'Schedule Performance', unit: 'ratio', target: '>=0.9', chartType: 'line' },
    { name: 'cpi', label: 'Cost Performance', unit: 'ratio', target: '>=0.95', chartType: 'line' },
    { name: 'active_sensors', label: 'Active Sensors', unit: 'count', target: '>=50', chartType: 'bar' },
    { name: 'open_p0_bugs', label: 'Open P0 Bugs', unit: 'count', target: '=0', chartType: 'bar' },
  ];

  function series(values: number[]): KpiPoint[] {
    return values.map((value, i) => ({
      metricName: '', value, timestamp: days(values.length - 1 - i),
    }));
  }

  const kpiSeries: Record<string, KpiPoint[]> = {
    spi: series([0.85, 0.83, 0.82, 0.82, 0.82]).map((p) => ({ ...p, metricName: 'spi' })),
    cpi: series([0.92, 0.91, 0.90, 0.90, 0.90]).map((p) => ({ ...p, metricName: 'cpi' })),
    active_sensors: series([12, 18, 24, 30, 32]).map((p) => ({ ...p, metricName: 'active_sensors' })),
    open_p0_bugs: series([0, 0, 1, 1, 1]).map((p) => ({ ...p, metricName: 'open_p0_bugs' })),
  };

  store.__seed({
    project: {
      id: projId,
      workspaceId,
      slug: 'smartfarm',
      name: 'SmartFarm',
      description: 'Agricultural IoT — shrimp pond monitoring',
      iconEmoji: '🦐',
      colorHex: '#10b981',
      status: 'active',
      startDate: days(120),
      currentPhaseId: 'sf-p2',
    },
    phases,
    tasks,
    decisions: [],
    violations,
    kpiDefs,
    kpiSeries,
    docs: [],
    docContents: {},
    activity: [
      {
        id: 'sf-a1', type: 'rule_violation', actorName: 'System', actorEmoji: '⚙️',
        message: 'Decision Latency: ADR-04 pending 22 days', createdAt: days(0.5),
      },
    ],
  });
}

function seedEVCharger(store: InMemoryProjectStore, workspaceId: string): void {
  const projId = 'pj-evcharger-uuid';
  store.__seed({
    project: {
      id: projId,
      workspaceId,
      slug: 'evcharger',
      name: 'EVCharger',
      description: 'EV charging stations — sold IP to partner Jan 2026',
      iconEmoji: '🔌',
      colorHex: '#6b7280',
      status: 'archived',
      startDate: days(365),
      endDate: days(30),
      currentPhaseId: undefined,
    },
    phases: [
      { id: 'ev-p1', projectId: projId, order: 1, name: 'R&D', status: 'completed', startedAt: days(365), completedAt: days(180) },
      { id: 'ev-p2', projectId: projId, order: 2, name: 'Pilot', status: 'completed', startedAt: days(180), completedAt: days(60) },
      { id: 'ev-p3', projectId: projId, order: 3, name: 'IP Transfer', status: 'completed', startedAt: days(60), completedAt: days(30) },
    ],
    tasks: [],
    decisions: [],
    violations: [],
    kpiDefs: [
      { name: 'spi', label: 'SPI', unit: 'ratio', target: '>=0.9', chartType: 'line' },
    ],
    kpiSeries: { spi: [{ metricName: 'spi', value: 1.0, timestamp: days(30) }] },
    docs: [],
    docContents: {},
    activity: [
      {
        id: 'ev-a1', type: 'phase_completed', actorName: 'Khoa', actorEmoji: '👤',
        message: 'IP transferred to partner — project archived', createdAt: days(30),
      },
    ],
  });
}

export function getProjectStore(): InMemoryProjectStore {
  if (!globalThis.__projectos_project_store) {
    globalThis.__projectos_project_store = makeStore();
  }
  return globalThis.__projectos_project_store;
}

export const DEMO_PROJECT_SLUG = DEMO_SLUG;
