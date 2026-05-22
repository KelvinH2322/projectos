/**
 * Rule 3: Decision Latency (Drucker)
 *
 * Source: docs/spec-v2/04-GOVERNANCE-ENGINE.md §Rule 3
 * Reference: Drucker, "The Effective Executive" (1967), Ch.7
 *
 * Flags pending decisions older than configured threshold. Severity escalates
 * with age. Per Drucker: "A decision not made within the right time-window
 * is itself a decision — and usually the wrong one."
 */

import type {
  Rule,
  RuleContext,
  RuleResult,
  Violation,
  Severity,
} from '../types';
import { daysBetween } from '../types';

interface DecisionLatencyConfig {
  thresholdDays: number;
  severityLadder: Array<{ days: number; severity: Severity }>;
  escalateTo: string[];
}

function readConfig(ctx: RuleContext): DecisionLatencyConfig {
  const g = ctx.manifest.governance ?? {};
  const raw = g.decision_latency ?? {};
  return {
    thresholdDays: raw.threshold_days ?? 7,
    severityLadder: (raw.severity_after_days ?? [
      { days: 7, severity: 'warning' },
      { days: 14, severity: 'critical' },
    ]) as Array<{ days: number; severity: Severity }>,
    escalateTo: raw.escalate_to ?? ['admin'],
  };
}

export const decisionLatencyRule: Rule = {
  id: 'decision_latency',
  name: 'Decision Latency (Drucker)',
  description: 'Escalate decisions pending past threshold to prevent rot.',
  theoreticalReference: 'Drucker, The Effective Executive (1967) Ch.7',

  async evaluate(ctx: RuleContext): Promise<RuleResult> {
    const config = readConfig(ctx);
    const pending = await ctx.getDecisions({ status: 'proposed' });
    const voting = await ctx.getDecisions({ status: 'voting' });
    const allStale = [...pending, ...voting];

    const violations: Violation[] = [];

    for (const d of allStale) {
      const age = daysBetween(d.createdAt, ctx.now);
      if (age < config.thresholdDays) continue;

      const severity = pickSeverity(age, config.severityLadder);

      violations.push({
        key: `decision_latency:${d.id}`,
        severity,
        target: { type: 'decision', id: d.id },
        message: `ADR-${d.adrNumber} "${d.title}" pending ${Math.floor(age)} day(s)`,
        context: {
          decisionId: d.id,
          adrNumber: d.adrNumber,
          ageDays: Math.floor(age * 10) / 10,
          status: d.status,
          proposedById: d.proposedById,
          escalateTo: config.escalateTo,
        },
        suggestedActions: [
          'Schedule decision meeting now',
          'Reject the decision with reason',
          'Break into smaller, faster decisions if too complex',
          'Defer explicitly with documented target date',
        ],
      });
    }

    return {
      ruleId: 'decision_latency',
      evaluatedAt: ctx.now,
      violations,
    };
  },
};

/**
 * Walk ladder from most-severe (highest days) downward.
 * Returns the severity for the highest threshold the age exceeds.
 */
function pickSeverity(
  age: number,
  ladder: Array<{ days: number; severity: Severity }>
): Severity {
  // Sort descending by days
  const sorted = [...ladder].sort((a, b) => b.days - a.days);
  for (const level of sorted) {
    if (age >= level.days) return level.severity;
  }
  return 'warning';
}
