import { z } from 'zod';
import { defineTool } from '../tool';
import type { ToolStore } from '../store';

const optionSchema = z.object({
  option: z.string().min(3).max(500),
  pros: z.array(z.string()).min(0).max(10),
  cons: z.array(z.string()).min(0).max(10),
  effort: z.enum(['low', 'medium', 'high']),
});

const input = z.object({
  project_id: z.string().uuid(),
  violation_id: z.string().uuid(),
  severity: z.enum(['info', 'warning', 'critical']),
  root_cause: z.string().min(10).max(1000),
  options: z.array(optionSchema).min(1).max(6),
  recommended_option_index: z.number().int().nonnegative(),
  rationale: z.string().min(10).max(2000),
  references: z.array(z.string()).max(20).optional(),
});

export function buildPostAdviceTool(store: ToolStore) {
  return defineTool(
    {
      name: 'post_advice',
      description:
        'Post structured advice on a violation. Required for PMO Advisor role.',
      inputSchema: input,
    },
    async (input, ctx) => {
      // Validate recommended index in range
      if (input.recommended_option_index >= input.options.length) {
        throw new Error(
          `recommended_option_index ${input.recommended_option_index} out of bounds (${input.options.length} options)`
        );
      }
      const result = await store.postAdvice({
        projectId: input.project_id,
        violationId: input.violation_id,
        severity: input.severity,
        rootCause: input.root_cause,
        options: input.options,
        recommendedOptionIndex: input.recommended_option_index,
        rationale: input.rationale,
        references: input.references,
        postedById: ctx.participantId,
      });
      return result;
    }
  );
}
