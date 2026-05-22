/**
 * Rule 2: WIP Limit (Lean)
 *
 * Source: docs/spec-v2/04-GOVERNANCE-ENGINE.md §Rule 2
 * Reference: Toyota Production System (Ohno), Kanban (Anderson)
 *
 * Counts in_progress tasks per participant. Flags when count > limit.
 * Limits come from manifest.governance.wip_limits (default + per-role + per-participant).
 */

import type { Rule, RuleContext, RuleResult, Violation } from '../types';

interface WipConfig {
  default: number;
  byRole: Record<string, number>;
  byParticipant: Record<string, number>;
}

function readWipConfig(ctx: RuleContext): WipConfig {
  const g = ctx.manifest.governance ?? {};
  const raw = g.wip_limits ?? {};
  return {
    default: raw.default ?? 3,
    byRole: raw.by_role ?? {},
    byParticipant: raw.by_participant ?? {},
  };
}

export const wipLimitRule: Rule = {
  id: 'wip_limit',
  name: 'WIP Limit (Lean)',
  description:
    'Limit in-progress tasks per participant to maintain flow throughput.',
  theoreticalReference: 'Toyota Production System (Ohno); Kanban (Anderson)',

  async evaluate(ctx: RuleContext): Promise<RuleResult> {
    const config = readWipConfig(ctx);
    const participants = await ctx.getParticipants();
    const allInProgress = await ctx.getTasks({ status: 'in_progress' });

    const violations: Violation[] = [];

    for (const p of participants) {
      const count = allInProgress.filter(
        (t) => t.assigneeParticipantId === p.id
      ).length;

      const limit = resolveLimit(p, config);

      if (count > limit) {
        violations.push({
          key: `wip_limit:${p.id}`,
          severity: count > limit * 2 ? 'critical' : 'warning',
          target: { type: 'participant', id: p.id },
          message: `${p.displayName} has ${count} task(s) in_progress (limit ${limit})`,
          context: {
            participantId: p.id,
            participantName: p.displayName,
            count,
            limit,
            overflow: count - limit,
          },
          suggestedActions: [
            `Complete or pause ${count - limit} task(s)`,
            'Re-assign tasks to underutilized participants',
            'If genuinely needed, raise WIP limit in manifest with rationale',
          ],
        });
      }
    }

    return {
      ruleId: 'wip_limit',
      evaluatedAt: ctx.now,
      violations,
    };
  },
};

/**
 * Resolution order: by_participant > by_role > default
 * Participant matched by `id` AND `displayName` (manifest can use either).
 */
function resolveLimit(
  participant: { id: string; displayName: string; roles: string[] },
  config: WipConfig
): number {
  // Per-participant override (try both id and displayName as key)
  if (config.byParticipant[participant.id] !== undefined) {
    return config.byParticipant[participant.id];
  }
  if (config.byParticipant[participant.displayName] !== undefined) {
    return config.byParticipant[participant.displayName];
  }

  // Per-role: lowest limit wins (most restrictive)
  let roleLimit: number | undefined;
  for (const role of participant.roles) {
    const lim = config.byRole[role];
    if (lim !== undefined) {
      roleLimit = roleLimit === undefined ? lim : Math.min(roleLimit, lim);
    }
  }
  if (roleLimit !== undefined) return roleLimit;

  return config.default;
}
