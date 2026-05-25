/**
 * Single Webhook Management — GET / PATCH / DELETE.
 *
 * GET    /api/v1/webhooks/:id — Get webhook details (secret redacted)
 * PATCH  /api/v1/webhooks/:id — Update webhook (url, events, active, description)
 * DELETE /api/v1/webhooks/:id — Delete webhook
 *
 * Auth: Bearer token (API key or OAuth access token)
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
import { WEBHOOK_EVENT_TYPES, type Webhook } from '@/lib/webhooks/types';
import { getWebhookStore } from '@/lib/webhooks/provider';

function redactWebhook(w: Webhook) {
  return {
    id: w.id,
    url: w.url,
    events: w.events,
    project_id: w.projectId ?? null,
    description: w.description ?? null,
    active: w.active,
    created_at: w.createdAt.toISOString(),
    last_delivered_at: w.lastDeliveredAt?.toISOString() ?? null,
    fail_count: w.failCount,
  };
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: RouteContext) {
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;

  const { id } = await ctx.params;
  const store = getWebhookStore();
  const webhook = await store.get(id);

  if (!webhook) {
    return jsonError(API_ERRORS.NOT_FOUND, { message: `Webhook ${id} not found` });
  }

  return jsonOk({ webhook: redactWebhook(webhook) });
}

const PatchWebhookSchema = z.object({
  url: z.string().url().optional(),
  events: z.array(z.enum(WEBHOOK_EVENT_TYPES)).min(1).optional(),
  active: z.boolean().optional(),
  description: z.string().optional(),
});

export async function PATCH(request: Request, ctx: RouteContext) {
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;

  const bodyResult = await parseJsonBody(request);
  if ('error' in bodyResult) return bodyResult.error;

  const parsed = PatchWebhookSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error.flatten());
  }

  const { id } = await ctx.params;
  const store = getWebhookStore();
  const webhook = await store.update(id, parsed.data);

  if (!webhook) {
    return jsonError(API_ERRORS.NOT_FOUND, { message: `Webhook ${id} not found` });
  }

  return jsonOk({ webhook: redactWebhook(webhook) });
}

export async function DELETE(request: Request, ctx: RouteContext) {
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;

  const { id } = await ctx.params;
  const store = getWebhookStore();
  const deleted = await store.delete(id);

  if (!deleted) {
    return jsonError(API_ERRORS.NOT_FOUND, { message: `Webhook ${id} not found` });
  }

  return jsonOk({ deleted: true });
}
