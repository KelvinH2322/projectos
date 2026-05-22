import { describe, it, expect } from 'vitest';
import { outputVsActivityRule } from '@/lib/governance/rules/output-vs-activity';
import { buildContext, makeTask } from './test-helpers';

const NOW = new Date('2026-05-22T12:00:00Z');
const old = new Date('2025-01-01T00:00:00Z'); // long enough ago to not be suppressed

function nEvents(n: number, type = 'message') {
  return Array(n)
    .fill(0)
    .map(() => ({ type, createdAt: new Date('2026-05-20T12:00:00Z') }));
}

describe('outputVsActivityRule', () => {
  it('no violations when project is too new (< 7 days)', async () => {
    const ctx = buildContext({
      now: NOW,
      projectCreatedAt: new Date('2026-05-20T00:00:00Z'),
      events: nEvents(200),
    });
    const result = await outputVsActivityRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('no violations when project quiet (0 activity, 0 deliverables)', async () => {
    const ctx = buildContext({
      now: NOW,
      projectCreatedAt: old,
    });
    const result = await outputVsActivityRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('no violations when deliverables exist in window', async () => {
    const ctx = buildContext({
      now: NOW,
      projectCreatedAt: old,
      tasks: [
        makeTask({
          isDeliverable: true,
          status: 'done',
          completedAt: new Date('2026-05-21T00:00:00Z'),
        }),
      ],
      events: nEvents(100),
    });
    const result = await outputVsActivityRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('flags warning when high activity but no deliverables', async () => {
    const ctx = buildContext({
      now: NOW,
      projectCreatedAt: old,
      events: nEvents(80),
      tasks: [],
    });
    const result = await outputVsActivityRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].severity).toBe('warning');
    expect(result.violations[0].context.activityCount).toBe(80);
    expect(result.violations[0].context.deliverableCount).toBe(0);
  });

  it('does not flag when activity below threshold (50)', async () => {
    const ctx = buildContext({
      now: NOW,
      projectCreatedAt: old,
      events: nEvents(30),
    });
    const result = await outputVsActivityRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('ignores deliverables completed OUTSIDE the window', async () => {
    const ctx = buildContext({
      now: NOW,
      projectCreatedAt: old,
      tasks: [
        makeTask({
          isDeliverable: true,
          status: 'done',
          completedAt: new Date('2026-04-01T00:00:00Z'), // 50+ days ago
        }),
      ],
      events: nEvents(100),
    });
    const result = await outputVsActivityRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
  });

  it('uses unique key per project for dedup', async () => {
    const ctx = buildContext({
      now: NOW,
      projectId: 'specific-project',
      projectCreatedAt: old,
      events: nEvents(80),
    });
    const result = await outputVsActivityRule.evaluate(ctx);
    expect(result.violations[0].key).toBe(
      'output_activity:project:specific-project'
    );
  });
});
