import { z } from 'zod';
import { defineTool } from '../tool';
import type { ToolStore } from '../store';

const input = z.object({
  violation_id: z.string().uuid(),
  reason: z.string().min(10).max(500),
  snooze_until: z.string().datetime().optional(),
});

export function buildAcknowledgeViolationTool(store: ToolStore) {
  return defineTool(
    {
      name: 'acknowledge_violation',
      description:
        'Snooze a rule violation with a documented reason. Default 24h.',
      inputSchema: input,
    },
    async (input, ctx) => {
      const snoozeUntil = input.snooze_until
        ? new Date(input.snooze_until)
        : new Date(Date.now() + 24 * 3600 * 1000);
      const result = await store.acknowledgeViolation({
        violationId: input.violation_id,
        ackById: ctx.participantId,
        reason: input.reason,
        snoozeUntil,
      });
      return result;
    }
  );
}
