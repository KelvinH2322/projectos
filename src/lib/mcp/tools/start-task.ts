import { z } from 'zod';
import { defineTool } from '../tool';
import type { ToolStore } from '../store';

const input = z.object({
  task_id: z.string().uuid(),
});

export function buildStartTaskTool(store: ToolStore) {
  return defineTool(
    {
      name: 'start_task',
      description: 'Mark a task as in_progress.',
      inputSchema: input,
    },
    async (input, ctx) => {
      const task = await store.startTask(input.task_id, ctx.participantId);
      return { task };
    }
  );
}
