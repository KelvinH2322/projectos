import { describe, it, expect } from 'vitest';
import { leadMeasureRule } from '@/lib/governance/rules/lead-measure';
import { buildContext, makePhase } from './test-helpers';

const NOW = new Date('2026-05-22T12:00:00Z');

function seriesAt(
  name: string,
  values: number[],
  daysAgo: number[] = []
): { [k: string]: Array<{ metricName: string; value: number; timestamp: Date }> } {
  return {
    [name]: values.map((v, i) => ({
      metricName: name,
      value: v,
      timestamp: new Date(
        NOW.getTime() - (daysAgo[i] ?? values.length - i - 1) * 86400_000
      ),
    })),
  };
}

describe('leadMeasureRule', () => {
  it('no violations when no active phases', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [makePhase({ status: 'completed' })],
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('no violations when active phase declares no lead measures', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [makePhase({ status: 'active', leadMeasures: [] })],
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('flags NO_DATA when measure declared but no values recorded', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          id: 'p-impl',
          status: 'active',
          leadMeasures: [{ name: 'test_coverage', target: '>=80' }],
        }),
      ],
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].context.issue).toBe('no_data');
    expect(result.violations[0].severity).toBe('info');
    expect(result.violations[0].key).toBe(
      'lead_measure:p-impl:test_coverage:no_data'
    );
  });

  it('passes when value meets target', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          status: 'active',
          leadMeasures: [{ name: 'test_coverage', target: '>=80' }],
        }),
      ],
      kpiSeries: seriesAt('test_coverage', [85]),
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('flags OFF_TARGET when value does not meet target', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          id: 'p-impl',
          status: 'active',
          leadMeasures: [{ name: 'test_coverage', target: '>=80' }],
        }),
      ],
      kpiSeries: seriesAt('test_coverage', [65]),
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].context.issue).toBe('off_target');
    expect(result.violations[0].context.currentValue).toBe(65);
    expect(result.violations[0].severity).toBe('warning');
  });

  it('flags BAD_TREND when trend conflicts with expected', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          status: 'active',
          leadMeasures: [
            {
              name: 'test_coverage',
              target: '>=80',
              trend: 'stable_or_increasing',
            },
          ],
        }),
      ],
      // declining series: 90 → 88 → 85 → 82
      kpiSeries: seriesAt('test_coverage', [90, 88, 85, 82]),
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].context.issue).toBe('bad_trend');
  });

  it('passes when trend matches expected', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          status: 'active',
          leadMeasures: [
            {
              name: 'test_coverage',
              target: '>=80',
              trend: 'stable_or_increasing',
            },
          ],
        }),
      ],
      // increasing: 82 → 85 → 88 → 91
      kpiSeries: seriesAt('test_coverage', [82, 85, 88, 91]),
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('treats stable as acceptable for stable_or_increasing', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          status: 'active',
          leadMeasures: [
            {
              name: 'test_coverage',
              target: '>=80',
              trend: 'stable_or_increasing',
            },
          ],
        }),
      ],
      kpiSeries: seriesAt('test_coverage', [85, 85, 85, 85]),
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('does not check trend when series < 4 points', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          status: 'active',
          leadMeasures: [
            {
              name: 'test_coverage',
              target: '>=80',
              trend: 'stable_or_increasing',
            },
          ],
        }),
      ],
      kpiSeries: seriesAt('test_coverage', [85, 90]),
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('handles multiple lead measures per phase', async () => {
    const ctx = buildContext({
      now: NOW,
      phases: [
        makePhase({
          status: 'active',
          leadMeasures: [
            { name: 'metric_a', target: '>=80' },
            { name: 'metric_b', target: '<=10' },
          ],
        }),
      ],
      kpiSeries: {
        ...seriesAt('metric_a', [85]),
        ...seriesAt('metric_b', [50]), // off-target
      },
    });
    const result = await leadMeasureRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].context.leadMeasure).toBe('metric_b');
  });
});
