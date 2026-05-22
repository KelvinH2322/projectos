import { describe, it, expect } from 'vitest';
import { phaseGateRule } from '@/lib/governance/rules/phase-gate';
import {
  buildContext,
  makePhase,
  makeTask,
  makeDecision,
} from './test-helpers';

describe('phaseGateRule', () => {
  it('returns no violations when no phases are transitioning', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({ id: 'p1', status: 'active' }),
        makePhase({ id: 'p2', status: 'completed' }),
      ],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('returns no violations when transitioning phase has all deliverables done', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { required_task_tags: ['mvp'] },
        }),
      ],
      tasks: [
        makeTask({
          phaseId: 'p1',
          isDeliverable: true,
          tags: ['mvp'],
          status: 'done',
        }),
      ],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('flags violation when deliverable task is incomplete', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { required_task_tags: ['mvp'] },
        }),
      ],
      tasks: [
        makeTask({
          phaseId: 'p1',
          isDeliverable: true,
          tags: ['mvp'],
          status: 'in_progress',
          title: 'Build core feature',
        }),
      ],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].severity).toBe('critical');
    expect(result.violations[0].context.missing).toEqual(
      expect.arrayContaining([expect.stringContaining('not done')])
    );
  });

  it('flags violation when no deliverable tasks exist for required tags', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { required_task_tags: ['mvp'] },
        }),
      ],
      tasks: [],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(JSON.stringify(result.violations[0].context.missing)).toMatch(
      /No deliverable tasks tagged/
    );
  });

  it('flags violation when required decision is missing', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { required_decisions: [10] },
        }),
      ],
      decisions: [],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(JSON.stringify(result.violations[0].context.missing)).toMatch(
      /ADR-10/
    );
  });

  it('flags violation when required decision is not accepted', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { required_decisions: [10] },
        }),
      ],
      decisions: [makeDecision({ adrNumber: 10, status: 'proposed' })],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(JSON.stringify(result.violations[0].context.missing)).toMatch(
      /ADR-10.*proposed/
    );
  });

  it('passes when required decisions are accepted', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { required_decisions: [10, 11] },
        }),
      ],
      decisions: [
        makeDecision({ adrNumber: 10, status: 'accepted' }),
        makeDecision({ adrNumber: 11, status: 'accepted' }),
      ],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('flags violation when coverage_min not met', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { coverage_min: 80 },
        }),
      ],
      kpiSeries: {
        test_coverage: [
          { metricName: 'test_coverage', value: 65, timestamp: new Date('2026-05-20') },
        ],
      },
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(JSON.stringify(result.violations[0].context.missing)).toMatch(
      /test_coverage 65.*80/
    );
  });

  it('flags violation when coverage_min required but no data', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { coverage_min: 80 },
        }),
      ],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(JSON.stringify(result.violations[0].context.missing)).toMatch(
      /never recorded/
    );
  });

  it('combines multiple missing items into one violation', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: {
            required_task_tags: ['mvp'],
            required_decisions: [10],
            coverage_min: 80,
          },
        }),
      ],
      tasks: [
        makeTask({
          phaseId: 'p1',
          isDeliverable: true,
          tags: ['mvp'],
          status: 'in_progress',
        }),
      ],
      decisions: [makeDecision({ adrNumber: 10, status: 'proposed' })],
      kpiSeries: {
        test_coverage: [
          { metricName: 'test_coverage', value: 60, timestamp: new Date('2026-05-20') },
        ],
      },
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect((result.violations[0].context.missing as string[]).length).toBe(3);
  });

  it('handles multiple transitioning phases independently', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'p1',
          status: 'transitioning',
          deliverableCriteria: { required_decisions: [10] },
        }),
        makePhase({
          id: 'p2',
          status: 'transitioning',
          deliverableCriteria: { required_decisions: [20] },
        }),
      ],
      decisions: [
        makeDecision({ adrNumber: 10, status: 'accepted' }),
        makeDecision({ adrNumber: 20, status: 'proposed' }),
      ],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].target.id).toBe('p2');
  });

  it('uses unique key per phase for dedup', async () => {
    const ctx = buildContext({
      phases: [
        makePhase({
          id: 'phase-foo',
          status: 'transitioning',
          deliverableCriteria: { required_decisions: [10] },
        }),
      ],
      decisions: [],
    });
    const result = await phaseGateRule.evaluate(ctx);
    expect(result.violations[0].key).toBe('phase_gate:phase-foo');
  });
});
