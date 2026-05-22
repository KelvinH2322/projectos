import { z } from 'zod';
import { defineTool } from '../tool';
import type { ToolStore } from '../store';

const input = z.object({
  task_id: z.string().uuid(),
  deliverable_refs: z.array(z.string()).max(20).optional(),
});

export function buildCompleteTaskTool(store: ToolStore) {
  return defineTool(
    {
      name: 'complete_task',
      description: 'Mark a task as done. Optionally link deliverable refs.',
      inputSchema: input,
    },
    async (input, ctx) => {
      const task = await store.completeTask(
        input.task_id,
        ctx.participantId,
        input.deliverable_refs
      );
      return { task };
    }
  );
}
