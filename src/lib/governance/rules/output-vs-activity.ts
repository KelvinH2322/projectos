/**
 * Rule 4: Output vs Activity (Drucker)
 *
 * Source: docs/spec-v2/04-GOVERNANCE-ENGINE.md §Rule 4
 * Reference: Drucker, "Managing for Results" (1964) §1
 *
 * Warns when there's lots of activity (events, commits) but few deliverables.
 * Catches "active without progress" — busy without shipping.
 */

import type { Rule, RuleContext, RuleResult, Violation } from '../types';
import { parseDurationMs, daysBetween } from '../types';

interface OutputActivityConfig {
  window: string;
  minDeliverables: number;
  activityThreshold: number;
  suppressInFirstDays: number;
}

function readConfig(ctx: RuleContext): OutputActivityConfig {
  const g = ctx.manifest.governance ?? {};
  const raw = g.output_activity ?? {};
  return {
    window: raw.window ?? '7d',
    minDeliverables: raw.min_deliverables ?? 1,
    activityThreshold: 50, // events count threshold above which "real activity"
    suppressInFirstDays: g.evaluator?.suppress_in_first_days ?? 7,
  };
}

export const outputVsActivityRule: Rule = {
  id: 'output_activity',
  name: 'Output vs Activity (Drucker)',
  description: 'Detect "active without progress" — busy without deliverables.',
  theoreticalReference: 'Drucker, Managing for Results (1964) §1',

  async evaluate(ctx: RuleContext): Promise<RuleResult> {
    const config = readConfig(ctx);

    // Suppress for brand-new projects
    const projectAge = daysBetween(ctx.project.createdAt, ctx.now);
    if (projectAge < config.suppressInFirstDays) {
      return {
        ruleId: 'output_activity',
        evaluatedAt: ctx.now,
        violations: [],
      };
    }

    const windowMs = parseDurationMs(config.window);
    const since = new Date(ctx.now.getTime() - windowMs);

    const completedDeliverables = await ctx.getTasks({
      isDeliverable: true,
      status: 'done',
      completedSince: since,
    });

    const events = await ctx.getEvents({ since });
    const activityCount = events.length;

    // No activity AND no deliverables = project is paused — don't flag
    if (activityCount === 0 && completedDeliverables.length === 0) {
      return {
        ruleId: 'output_activity',
        evaluatedAt: ctx.now,
        violations: [],
      };
    }

    // Many activities but few deliverables → flag
    if (
      completedDeliverables.length < config.minDeliverables &&
      activityCount >= config.activityThreshold
    ) {
      const violations: Violation[] = [
        {
          key: `output_activity:project:${ctx.projectId}`,
          severity: 'warning',
          target: { type: 'project', id: ctx.projectId },
          message: `${activityCount} activities in last ${config.window} but only ${completedDeliverables.length} deliverable(s) completed`,
          context: {
            projectId: ctx.projectId,
            activityCount,
            deliverableCount: completedDeliverables.length,
            window: config.window,
            minDeliverables: config.minDeliverables,
          },
          suggestedActions: [
            'Identify in-flight deliverables and push to completion',
            'If activities ARE necessary infra work, mark relevant tasks as is_deliverable=true',
            'Review WIP limit — too many in-progress prevents completion',
          ],
        },
      ];
      return {
        ruleId: 'output_activity',
        evaluatedAt: ctx.now,
        violations,
      };
    }

    return {
      ruleId: 'output_activity',
      evaluatedAt: ctx.now,
      violations: [],
    };
  },
};
