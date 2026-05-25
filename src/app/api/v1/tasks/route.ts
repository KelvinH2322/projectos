/**
 * POST /api/v1/tasks — Create a new task in a project.
 *
 * Body:
 *   project_id: string (UUID)
 *   title: string
 *   description?: string
 *   phase_id?: string (UUID)
 *   assignee_id?: string (UUID)
 *   is_deliverable?: boolean
 *   tags?: string[]
 *
 * Auth: Bearer token (API key or OAuth access token)
 *
 * Returns: { ok: true, data: { task } }
 */

import { z } from 'zod';
import {
  authenticateRequest,
  parseJsonBody,
  jsonOk,
  jsonError,
  jsonValidationError,
  API_ERRORS,
} from '@/lib/api/helpers';
import { InMemoryToolStore } from '@/lib/mcp/store';
import { emitTaskCreated } from '@/lib/webhooks/emitter';

const CreateTaskSchema = z.object({
  project_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  phase_id: z.string().uuid().optional(),
  assignee_id: z.string().uuid().optional(),
  is_deliverable: z.boolean().optional(),
  tags: z.array(z.string()).max(20).optional(),
});

// Singleton store (shared with MCP in real prod, InMemory for now)
const globalForApi = globalThis as unknown as { __apiToolStore?: InMemoryToolStore };
function getToolStore(): InMemoryToolStore {
  if (!globalForApi.__apiToolStore) {
    globalForApi.__apiToolStore = new InMemoryToolStore();
  }
  return globalForApi.__apiToolStore;
}

export async function POST(request: Request) {
  // 1. Authenticate
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;
  const { identity } = authResult;

  // 2. Parse body
  const bodyResult = await parseJsonBody(request);
  if ('error' in bodyResult) return bodyResult.error;

  // 3. Validate
  const parsed = CreateTaskSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error.flatten());
  }

  const { project_id, title, description, phase_id, assignee_id, is_deliverable, tags } = parsed.data;

  try {
    const store = getToolStore();
    const task = await store.createTask({
      projectId: project_id,
      title,
      description,
      phaseId: phase_id,
      assigneeId: assignee_id,
      isDeliverable: is_deliverable,
      tags,
      createdById: identity.id,
    });

    const taskData = {
      id: task.id,
      project_id: task.projectId,
      title: task.title,
      status: task.status,
      phase_id: task.phaseId,
      assignee_id: task.assigneeId,
      is_deliverable: task.isDeliverable,
      tags: task.tags,
    };

    // Fire webhook (non-blocking)
    emitTaskCreated(project_id, taskData);

    return jsonOk({ task: taskData }, 201);
  } catch (err) {
    return jsonError(API_ERRORS.INTERNAL, {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
