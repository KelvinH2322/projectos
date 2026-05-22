import { z } from 'zod';
import { defineTool } from '../tool';
import type { ToolStore, TaskRow } from '../store';

const createTaskInput = z.object({
  project_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  phase_id: z.string().uuid().optional(),
  assignee_participant_id: z.string().uuid().optional(),
  is_deliverable: z.boolean().optional(),
  tags: z.array(z.string()).max(20).optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskInput>;

export function buildCreateTaskTool(store: ToolStore) {
  return defineTool(
    {
      name: 'create_task',
      description: 'Create a new task in a project.',
      inputSchema: createTaskInput,
    },
    async (input, ctx): Promise<{ task: TaskRow }> => {
      const task = await store.createTask({
        projectId: input.project_id,
        title: input.title,
        description: input.description,
        phaseId: input.phase_id,
        assigneeId: input.assignee_participant_id,
        isDeliverable: input.is_deliverable,
        tags: input.tags,
        createdById: ctx.participantId,
      });
      return { task };
    }
  );
}
