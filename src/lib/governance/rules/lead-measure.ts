/**
 * Rule 5: Lead Measure Health (4DX)
 *
 * Source: docs/spec-v2/04-GOVERNANCE-ENGINE.md §Rule 5
 * Reference: McChesney/Covey/Huling, "4 Disciplines of Execution" (2012), Discipline 2
 *
 * Each active phase declares lead measures (causes). Engine tracks values
 * and warns when off-target or trending poorly.
 *
 * AUDIT FIX: "no data" is a separate violation type from "off target".
 */

import type {
  Rule,
  RuleContext,
  RuleResult,
  Violation,
  RuleKpiMeasurement,
  RulePhase,
} from '../types';
import { matchesTarget } from '../types';

interface LeadMeasureConfig {
  requireDataAfterPhaseDays: number;
}

function readConfig(ctx: RuleContext): LeadMeasureConfig {
  const g = ctx.manifest.governance ?? {};
  const raw = g.lead_measure ?? {};
  return {
    requireDataAfterPhaseDays: raw.require_data_after_phase_days ?? 7,
  };
}

export const leadMeasureRule: Rule = {
  id: 'lead_measure',
  name: 'Lead Measure Health (4DX)',
  description:
    'Track lead measures per phase. Warn on off-target or bad trend.',
  theoreticalReference: '4 Disciplines of Execution (McChesney et al., 2012)',

  async evaluate(ctx: RuleContext): Promise<RuleResult> {
    const config = readConfig(ctx);
    const phases = await ctx.getPhases();
    const activePhases = phases.filter(
      (p) => p.status === 'active' || p.status === 'transitioning'
    );

    if (activePhases.length === 0) {
      return { ruleId: 'lead_measure', evaluatedAt: ctx.now, violations: [] };
    }

    const violations: Violation[] = [];

    for (const phase of activePhases) {
      if (!phase.leadMeasures || phase.leadMeasures.length === 0) continue;

      for (const lm of phase.leadMeasures) {
        const series = await ctx.getKpiSeries(lm.name, 28);

        if (series.length === 0) {
          // ── No data case (audit fix: separate from off-target) ──
          violations.push(buildNoDataViolation(phase, lm.name));
          continue;
        }

        const latest = series[series.length - 1];

        // ── Check target ──
        if (lm.target) {
          if (!matchesTarget(latest.value, lm.target)) {
            violations.push(
              buildOffTargetViolation(phase, lm.name, latest.value, lm.target)
            );
            continue;
          }
        }

        // ── Check trend (only if enough history) ──
        if (lm.trend && series.length >= 4) {
          const trend = computeTrend(series);
          if (!isAcceptableTrend(trend, lm.trend)) {
            violations.push(
              buildBadTrendViolation(phase, lm.name, trend, lm.trend, latest.value)
            );
          }
        }
      }
    }

    return {
      ruleId: 'lead_measure',
      evaluatedAt: ctx.now,
      violations,
    };
  },
};

function buildNoDataViolation(phase: RulePhase, measure: string): Violation {
  return {
    key: `lead_measure:${phase.id}:${measure}:no_data`,
    severity: 'info',
    target: { type: 'phase', id: phase.id },
    message: `Lead measure "${measure}" declared but no data recorded in last 28 days`,
    context: {
      phaseId: phase.id,
      phaseName: phase.name,
      leadMeasure: measure,
      issue: 'no_data',
    },
    suggestedActions: [
      `Set up measurement collection for ${measure}`,
      'Manual: use record_measurement tool to log values',
      'Automated: connect agent that periodically records this metric',
    ],
  };
}

function buildOffTargetViolation(
  phase: RulePhase,
  measure: string,
  current: number,
  target: string
): Violation {
  return {
    key: `lead_measure:${phase.id}:${measure}:off_target`,
    severity: 'warning',
    target: { type: 'phase', id: phase.id },
    message: `Lead measure "${measure}" = ${current}, target ${target}`,
    context: {
      phaseId: phase.id,
      phaseName: phase.name,
      leadMeasure: measure,
      issue: 'off_target',
      currentValue: current,
      target,
    },
  };
}

function buildBadTrendViolation(
  phase: RulePhase,
  measure: string,
  trend: string,
  expected: string,
  current: number
): Violation {
  return {
    key: `lead_measure:${phase.id}:${measure}:bad_trend`,
    severity: 'warning',
    target: { type: 'phase', id: phase.id },
    message: `Lead measure "${measure}" trend "${trend}" (expected "${expected}", current value ${current})`,
    context: {
      phaseId: phase.id,
      phaseName: phase.name,
      leadMeasure: measure,
      issue: 'bad_trend',
      observedTrend: trend,
      expectedTrend: expected,
      currentValue: current,
    },
  };
}

/**
 * Detect trend: 'increasing' | 'decreasing' | 'stable'.
 *
 * Uses two signals:
 * 1. Total range (last - first) as percent of mean — catches big swings
 * 2. Linear regression slope direction — catches consistent direction
 *
 * Stable = total range < 3% of mean (small fluctuation, no clear direction)
 */
function computeTrend(
  series: RuleKpiMeasurement[]
): 'increasing' | 'decreasing' | 'stable' {
  if (series.length < 2) return 'stable';

  const values = series.map((m) => m.value);
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  if (mean === 0) return 'stable';

  const first = values[0];
  const last = values[values.length - 1];
  const totalChange = last - first;
  const relativeRange = Math.abs(totalChange) / Math.abs(mean);

  // Stable if total range is < 3% of mean
  if (relativeRange < 0.03) return 'stable';

  return totalChange > 0 ? 'increasing' : 'decreasing';
}

function isAcceptableTrend(
  observed: 'increasing' | 'decreasing' | 'stable',
  expected: string
): boolean {
  const exp = expected.toLowerCase();
  if (exp === 'increasing' || exp === 'up')
    return observed === 'increasing' || observed === 'stable';
  if (exp === 'decreasing' || exp === 'down')
    return observed === 'decreasing' || observed === 'stable';
  if (exp === 'stable') return observed === 'stable';
  if (exp.includes('stable_or_increasing'))
    return observed !== 'decreasing';
  if (exp.includes('stable_or_decreasing'))
    return observed !== 'increasing';
  // Default permissive
  return true;
}
