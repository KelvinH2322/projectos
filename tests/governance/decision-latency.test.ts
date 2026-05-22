import { describe, it, expect } from 'vitest';
import { decisionLatencyRule } from '@/lib/governance/rules/decision-latency';
import { buildContext, makeDecision } from './test-helpers';

const NOW = new Date('2026-05-22T12:00:00Z');
const daysAgo = (d: number) =>
  new Date(NOW.getTime() - d * 86400_000);

describe('decisionLatencyRule', () => {
  it('returns no violations when there are no decisions', async () => {
    const ctx = buildContext({ now: NOW });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('does not flag fresh decisions (< 7 days)', async () => {
    const ctx = buildContext({
      now: NOW,
      decisions: [
        makeDecision({ status: 'proposed', createdAt: daysAgo(3) }),
        makeDecision({ status: 'proposed', createdAt: daysAgo(6) }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('flags warning for 7-day pending decision', async () => {
    const ctx = buildContext({
      now: NOW,
      decisions: [
        makeDecision({
          id: 'd-stale',
          adrNumber: 12,
          status: 'proposed',
          createdAt: daysAgo(8),
        }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].severity).toBe('warning');
    expect(result.violations[0].context.ageDays).toBeGreaterThanOrEqual(8);
  });

  it('escalates to critical at 14+ days', async () => {
    const ctx = buildContext({
      now: NOW,
      decisions: [
        makeDecision({ status: 'proposed', createdAt: daysAgo(20) }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].severity).toBe('critical');
  });

  it('respects custom threshold from manifest', async () => {
    const ctx = buildContext({
      now: NOW,
      manifest: {
        governance: {
          decision_latency: { threshold_days: 3 },
        },
      },
      decisions: [
        makeDecision({ status: 'proposed', createdAt: daysAgo(4) }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
  });

  it('ignores accepted decisions', async () => {
    const ctx = buildContext({
      now: NOW,
      decisions: [
        makeDecision({ status: 'accepted', createdAt: daysAgo(30) }),
        makeDecision({ status: 'rejected', createdAt: daysAgo(30) }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('also flags voting status', async () => {
    const ctx = buildContext({
      now: NOW,
      decisions: [
        makeDecision({ status: 'voting', createdAt: daysAgo(10) }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].context.status).toBe('voting');
  });

  it('returns one violation per stale decision', async () => {
    const ctx = buildContext({
      now: NOW,
      decisions: [
        makeDecision({ id: 'd1', status: 'proposed', createdAt: daysAgo(10) }),
        makeDecision({ id: 'd2', status: 'proposed', createdAt: daysAgo(20) }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations).toHaveLength(2);
  });

  it('uses unique key per decision', async () => {
    const ctx = buildContext({
      now: NOW,
      decisions: [
        makeDecision({ id: 'd-uuid-x', status: 'proposed', createdAt: daysAgo(10) }),
      ],
    });
    const result = await decisionLatencyRule.evaluate(ctx);
    expect(result.violations[0].key).toBe('decision_latency:d-uuid-x');
  });
});
