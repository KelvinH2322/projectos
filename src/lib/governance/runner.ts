/**
 * Governance Engine — runner.
 *
 * Orchestrates per-project rule evaluation. Production wires to chokidar
 * + cron interval; tests invoke evaluateProject(ctx) directly.
 */

import type { RuleContext, RuleResult } from './types';
import { ALL_RULES } from './rules';
import {
  reconcileViolations,
  type ReconcilerAdapter,
  type ReconcileSummary,
} from './reconciler';

export interface ProjectEvaluationResult {
  projectId: string;
  evaluatedAt: Date;
  ruleResults: RuleResult[];
  reconciliations: ReconcileSummary[];
  errors: Array<{ ruleId: string; message: string }>;
}

/**
 * Evaluate all 5 rules for a project. Optional `adapter` reconciles into DB.
 * Each rule runs independently; one failure does NOT stop others.
 */
export async function evaluateProject(
  ctx: RuleContext,
  adapter?: ReconcilerAdapter
): Promise<ProjectEvaluationResult> {
  const ruleResults: RuleResult[] = [];
  const reconciliations: ReconcileSummary[] = [];
  const errors: Array<{ ruleId: string; message: string }> = [];

  for (const rule of ALL_RULES) {
    try {
      const result = await rule.evaluate(ctx);
      ruleResults.push(result);

      if (adapter) {
        const summary = await reconcileViolations(
          ctx.projectId,
          rule.id,
          result.violations,
          adapter
        );
        reconciliations.push(summary);
      }
    } catch (err) {
      errors.push({
        ruleId: rule.id,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    projectId: ctx.projectId,
    evaluatedAt: ctx.now,
    ruleResults,
    reconciliations,
    errors,
  };
}
