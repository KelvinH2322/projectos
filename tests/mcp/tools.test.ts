import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryToolStore } from '@/lib/mcp/store';
import { InMemoryAuditAdapter, type CallerContext } from '@/lib/mcp/tool';
import { buildAllTools } from '@/lib/mcp/tools';
import type { Tool } from '@/lib/mcp/tools';

// Valid v4 UUIDs (version=4, variant=8-b)
const PROJ = '01234567-89ab-4cde-9012-3456789abcde';
const PARTICIPANT = '11111111-2222-4333-8444-555555555555';
const TASK_ID_FAKE = '22222222-3333-4444-9555-666666666666';
const VIOLATION_ID = '33333333-4444-4555-a666-777777777777';

interface SetupResult {
  store: InMemoryToolStore;
  audit: InMemoryAuditAdapter;
  ctx: CallerContext;
  tools: Map<string, Tool>;
}

function setup(over: Partial<CallerContext> = {}): SetupResult {
  const store = new InMemoryToolStore();
  const audit = new InMemoryAuditAdapter();
  const ctx: CallerContext = {
    participantId: PARTICIPANT,
    participantType: 'agent',
    roleSlugs: ['scrum_master'], // scrum_master has most tool permissions
    projectId: PROJ,
    audit,
    ...over,
  };
  const tools = new Map(buildAllTools(store).map((t) => [t.spec.name, t]));
  return { store, audit, ctx, tools };
}

describe('create_task', () => {
  it('creates task with valid input', async () => {
    const s = setup();
    const r = await s.tools.get('create_task')!.invoke(
      { project_id: PROJ, title: 'My task' },
      s.ctx
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      const o = r.output as { task: { title: string; status: string } };
      expect(o.task.title).toBe('My task');
      expect(o.task.status).toBe('todo');
    }
  });

  it('denies for role without create_task permission', async () => {
    const s = setup({ roleSlugs: ['pmo_advisor'] });
    const r = await s.tools.get('create_task')!.invoke(
      { project_id: PROJ, title: 'X' },
      s.ctx
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32001);
  });

  it('rejects empty title (Zod)', async () => {
    const s = setup();
    const r = await s.tools.get('create_task')!.invoke(
      { project_id: PROJ, title: '' },
      s.ctx
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32003);
  });
});

describe('start_task', () => {
  // Note: start_task is admin-only by design. Agents don't start tasks.
  it('starts an existing todo task (as admin)', async () => {
    const s = setup({ roleSlugs: ['admin'], participantType: 'human' });
    const created = await s.store.createTask({
      projectId: PROJ,
      title: 'X',
      createdById: PARTICIPANT,
    });
    const r = await s.tools.get('start_task')!.invoke(
      { task_id: created.id },
      s.ctx
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.output as { task: { status: string } }).task.status).toBe('in_progress');
  });

  it('fails when task not found (admin role, handler-level error)', async () => {
    const s = setup({ roleSlugs: ['admin'], participantType: 'human' });
    const r = await s.tools.get('start_task')!.invoke(
      { task_id: TASK_ID_FAKE },
      s.ctx
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32000);
  });

  it('denies for agent role lacking start_task', async () => {
    const s = setup({ roleSlugs: ['pmo_advisor'] });
    const r = await s.tools.get('start_task')!.invoke(
      { task_id: TASK_ID_FAKE },
      s.ctx
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32001);
  });
});

describe('complete_task', () => {
  it('completes an in_progress task (as admin)', async () => {
    const s = setup({ roleSlugs: ['admin'], participantType: 'human' });
    const created = await s.store.createTask({
      projectId: PROJ,
      title: 'X',
      createdById: PARTICIPANT,
    });
    await s.store.startTask(created.id, PARTICIPANT);
    const r = await s.tools.get('complete_task')!.invoke(
      { task_id: created.id },
      s.ctx
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.output as { task: { status: string } }).task.status).toBe('done');
  });

  it('fails when task already done', async () => {
    const s = setup({ roleSlugs: ['admin'], participantType: 'human' });
    const created = await s.store.createTask({
      projectId: PROJ,
      title: 'X',
      createdById: PARTICIPANT,
    });
    await s.store.startTask(created.id, PARTICIPANT);
    await s.store.completeTask(created.id, PARTICIPANT);
    const r = await s.tools.get('complete_task')!.invoke(
      { task_id: created.id },
      s.ctx
    );
    expect(r.ok).toBe(false);
  });
});

describe('record_measurement', () => {
  it('records a numeric measurement', async () => {
    const s = setup();
    const r = await s.tools.get('record_measurement')!.invoke(
      {
        project_id: PROJ,
        metric_name: 'test_coverage',
        value: 82.5,
        unit: 'percent',
      },
      s.ctx
    );
    expect(r.ok).toBe(true);
    expect(s.store.measurements).toHaveLength(1);
    expect(s.store.measurements[0].value).toBe(82.5);
  });

  it('rejects non-finite value (Infinity)', async () => {
    const s = setup();
    const r = await s.tools.get('record_measurement')!.invoke(
      {
        project_id: PROJ,
        metric_name: 'test',
        value: Number.POSITIVE_INFINITY,
      },
      s.ctx
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32003);
  });
});

describe('acknowledge_violation', () => {
  it('snoozes existing violation', async () => {
    const s = setup({ roleSlugs: ['pmo_advisor'] });
    s.store.seedViolation(VIOLATION_ID);
    const r = await s.tools.get('acknowledge_violation')!.invoke(
      {
        violation_id: VIOLATION_ID,
        reason: 'Acknowledged — known limitation per ADR-12',
      },
      s.ctx
    );
    expect(r.ok).toBe(true);
    expect(s.store.acknowledgments).toHaveLength(1);
  });

  it('rejects too-short reason (Zod min 10)', async () => {
    const s = setup({ roleSlugs: ['pmo_advisor'] });
    s.store.seedViolation(VIOLATION_ID);
    const r = await s.tools.get('acknowledge_violation')!.invoke(
      { violation_id: VIOLATION_ID, reason: 'ok' },
      s.ctx
    );
    expect(r.ok).toBe(false);
  });

  it('denies for role without violations:ack permission', async () => {
    // architect doesn't have acknowledge_violation tool
    const s = setup({ roleSlugs: ['architect'] });
    s.store.seedViolation(VIOLATION_ID);
    const r = await s.tools.get('acknowledge_violation')!.invoke(
      { violation_id: VIOLATION_ID, reason: 'Long enough reason here' },
      s.ctx
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32001);
  });
});

describe('post_advice', () => {
  it('posts structured advice', async () => {
    const s = setup({ roleSlugs: ['pmo_advisor'] });
    const r = await s.tools.get('post_advice')!.invoke(
      {
        project_id: PROJ,
        violation_id: VIOLATION_ID,
        severity: 'warning',
        root_cause: 'WIP exceeded for participant due to over-commitment',
        options: [
          {
            option: 'Defer 2 non-critical tasks to next sprint',
            pros: ['Restores WIP limit', 'Maintains focus'],
            cons: ['Delays features F1, F2 by 1 sprint'],
            effort: 'low',
          },
        ],
        recommended_option_index: 0,
        rationale:
          'Per Lean principle: limit WIP to maintain flow. PMBoK §9.2.1 corroborates.',
      },
      s.ctx
    );
    expect(r.ok).toBe(true);
    expect(s.store.advices).toHaveLength(1);
  });

  it('rejects out-of-bounds recommended_option_index', async () => {
    const s = setup({ roleSlugs: ['pmo_advisor'] });
    const r = await s.tools.get('post_advice')!.invoke(
      {
        project_id: PROJ,
        violation_id: VIOLATION_ID,
        severity: 'warning',
        root_cause: 'Some root cause that is long enough for validation',
        options: [
          {
            option: 'Only one option',
            pros: [],
            cons: [],
            effort: 'low',
          },
        ],
        recommended_option_index: 5,  // out of bounds
        rationale: 'Some rationale of sufficient length',
      },
      s.ctx
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32000);
  });

  it('denies for role lacking post_advice tool', async () => {
    const s = setup({ roleSlugs: ['code_reviewer'] });  // has post_advice actually
    // code_reviewer DOES have post_advice, switch to a role that doesn't
    // Looking at roles: all 6 built-in roles have post_advice. So test denial differently:
    const s2 = setup({ roleSlugs: ['nonexistent'] });
    const r = await s2.tools.get('post_advice')!.invoke(
      {
        project_id: PROJ,
        violation_id: VIOLATION_ID,
        severity: 'warning',
        root_cause: 'irrelevant for this test',
        options: [{ option: 'opt', pros: [], cons: [], effort: 'low' }],
        recommended_option_index: 0,
        rationale: 'irrelevant for this test',
      },
      s2.ctx
    );
    expect(r.ok).toBe(false);
  });
});

describe('audit log integration', () => {
  it('every tool call writes one audit entry', async () => {
    const s = setup();
    await s.tools.get('create_task')!.invoke(
      { project_id: PROJ, title: 'task 1' },
      s.ctx
    );
    await s.tools.get('create_task')!.invoke(
      { project_id: PROJ, title: 'task 2' },
      s.ctx
    );
    expect(s.audit.entries).toHaveLength(2);
    expect(s.audit.entries[0].toolName).toBe('create_task');
    expect(s.audit.entries[1].toolName).toBe('create_task');
  });
});
