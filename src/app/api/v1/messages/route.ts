/**
 * POST /api/v1/messages — Post a message to a project channel.
 *
 * Body:
 *   project_id: string (UUID)
 *   channel: string (channel name, e.g. "general")
 *   content: string (message body, supports @mentions + /slash commands)
 *   parent_id?: string (UUID, for thread replies)
 *
 * Auth: Bearer token (API key or OAuth access token)
 *
 * Returns: { ok: true, data: { message, mentions, refs } }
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
import { getMessageStore } from '@/lib/messages/provider';
import { MessageService } from '@/lib/messages/service';
import { emitMessagePosted } from '@/lib/webhooks/emitter';

const PostMessageSchema = z.object({
  project_id: z.string().uuid(),
  channel: z.string().min(1).max(100),
  content: z.string().min(1).max(10000),
  parent_id: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  // 1. Authenticate
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;
  const { identity } = authResult;

  // 2. Parse body
  const bodyResult = await parseJsonBody(request);
  if ('error' in bodyResult) return bodyResult.error;

  // 3. Validate
  const parsed = PostMessageSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error.flatten());
  }

  const { project_id, channel, content, parent_id } = parsed.data;

  try {
    // 4. Resolve channel
    const store = getMessageStore();
    const channelObj = await store.getChannelByName(project_id, channel);
    if (!channelObj) {
      return jsonError(API_ERRORS.NOT_FOUND, {
        message: `Channel "${channel}" not found in project ${project_id}`,
      });
    }

    // 5. Post message via service (handles mentions + slash parsing)
    const service = new MessageService(store);
    const result = await service.postMessage({
      projectId: project_id,
      channelId: channelObj.id,
      authorId: identity.id,
      content,
      parentId: parent_id,
    });

    const messageData = {
      id: result.message.id,
      channel_id: result.message.channelId,
      author_id: result.message.authorId,
      content: result.message.content,
      parent_id: result.message.parentId,
      created_at: result.message.createdAt.toISOString(),
    };

    // Fire webhook (non-blocking)
    emitMessagePosted(project_id, messageData);

    return jsonOk({
      message: messageData,
      mentions: result.mentions,
      refs: result.refs,
    }, 201);
  } catch (err) {
    return jsonError(API_ERRORS.INTERNAL, {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
