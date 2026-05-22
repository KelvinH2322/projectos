/**
 * Rule 1: Phase Gate (PMP)
 *
 * Source: docs/spec-v2/04-GOVERNANCE-ENGINE.md §Rule 1
 * Reference: PMBoK 6th Ed §4.4.3.5 — Phase Gate Reviews
 *
 * Detects phases marked status='transitioning' where deliverable criteria
 * are not yet met. Returns one violation per blocked transition with
 * specific missing items listed.
 */

import type {
  Rule,
  RuleContext,
  RuleResult,
  Violation,
  RulePhase,
  RuleDecision,
} from '../types';

export const phaseGateRule: Rule = {
  id: 'phase_gate',
  name: 'Phase Gate (PMP)',
  description: 'Block phase transition when deliverable criteria are unmet.',
  theoreticalReference: 'PMBoK 6th Ed §4.4.3.5',

  async evaluate(ctx: RuleContext): Promise<RuleResult> {
    const phases = await ctx.getPhases();
    const transitioning = phases.filter((p) => p.status === 'transitioning');

    if (transitioning.length === 0) {
      return { ruleId: 'phase_gate', evaluatedAt: ctx.now, violations: [] };
    }

    const violations: Violation[] = [];

    for (const phase of transitioning) {
      const missing: string[] = [];
      const criteria = phase.deliverableCriteria ?? {};

      // ─── Check required task tags ───
      if (criteria.required_task_tags && criteria.required_task_tags.length > 0) {
        const tagsToCheck = criteria.required_task_tags;
        // Tasks in this phase + matching at least one required tag
        const phaseTasks = await ctx.getTasks({ phaseId: phase.id });
        const taggedDeliverables = phaseTasks.filter(
          (t) =>
            t.isDeliverable && t.tags.some((tag) => tagsToCheck.includes(tag))
        );
        const incomplete = taggedDeliverables.filter((t) => t.status !== 'done');

        if (incomplete.length > 0) {
          missing.push(
            `${incomplete.length} deliverable task(s) not done: ${incomplete
              .slice(0, 3)
              .map((t) => `"${t.title}"`)
              .join(', ')}${incomplete.length > 3 ? ', ...' : ''}`
          );
        }

        if (taggedDeliverables.length === 0) {
          missing.push(
            `No deliverable tasks tagged with [${tagsToCheck.join(', ')}] found for phase`
          );
        }
      }

      // ─── Check required decisions accepted ───
      if (
        criteria.required_decisions &&
        criteria.required_decisions.length > 0
      ) {
        const allDecisions = await ctx.getDecisions();
        const adrNumbersWanted = criteria.required_decisions.map((d) =>
          normalizeAdrNumber(d)
        );
        const found = allDecisions.filter((d) =>
          adrNumbersWanted.includes(d.adrNumber)
        );
        const notAccepted = found.filter((d) => d.status !== 'accepted');
        const missingAdrs = adrNumbersWanted.filter(
          (n) => !found.some((d) => d.adrNumber === n)
        );

        if (missingAdrs.length > 0) {
          missing.push(
            `Required decisions missing: ${missingAdrs.map((n) => `ADR-${n}`).join(', ')}`
          );
        }
        if (notAccepted.length > 0) {
          missing.push(
            `Required decisions not accepted: ${notAccepted
              .map((d) => `ADR-${d.adrNumber} (${d.status})`)
              .join(', ')}`
          );
        }
      }

      // ─── Check KPI thresholds (e.g., coverage) ───
      if (typeof criteria.coverage_min === 'number') {
        const series = await ctx.getKpiSeries('test_coverage', 30);
        const latest = series[series.length - 1];
        if (!latest) {
          missing.push(
            `test_coverage required ≥ ${criteria.coverage_min} but never recorded`
          );
        } else if (latest.value < criteria.coverage_min) {
          missing.push(
            `test_coverage ${latest.value} < ${criteria.coverage_min} (required)`
          );
        }
      }

      if (missing.length > 0) {
        violations.push(buildViolation(phase, missing));
      }
    }

    return {
      ruleId: 'phase_gate',
      evaluatedAt: ctx.now,
      violations,
    };
  },
};

function buildViolation(phase: RulePhase, missing: string[]): Violation {
  return {
    key: `phase_gate:${phase.id}`,
    severity: 'critical',
    target: { type: 'phase', id: phase.id },
    message: `Phase "${phase.name}" cannot transition: ${missing.length} criteria unmet`,
    context: {
      phaseId: phase.id,
      phaseName: phase.name,
      missing,
    },
    suggestedActions: [
      'Complete missing deliverable tasks',
      'Get required ADRs approved',
      'Raise quality KPIs (coverage, etc.) to required thresholds',
      'If exception needed, project admin overrides with documented reason',
    ],
  };
}

/**
 * Accept either "ADR-12", "ADR-012", 12 → returns 12.
 */
function normalizeAdrNumber(input: string | number): number {
  if (typeof input === 'number') return input;
  const match = String(input).match(/(\d+)/);
  return match ? Number(match[1]) : NaN;
}
