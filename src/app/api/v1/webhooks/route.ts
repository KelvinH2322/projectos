/**
 * Webhook Management API — list + create webhooks.
 *
 * POST /api/v1/webhooks — Register a new webhook
 * GET  /api/v1/webhooks — List all webhooks (secrets redacted)
 *
 * Auth: Bearer token (API key or OAuth access token)
 */

import {
  authenticateRequest,
  parseJsonBody,
  jsonOk,
  jsonError,
  jsonValidationError,
  API_ERRORS,
} from '@/lib/api/helpers';
import { WebhookCreateSchema, type Webhook } from '@/lib/webhooks/types';
import { getWebhookStore } from '@/lib/webhooks/provider';

/** Redact webhook secret for API responses */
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

export async function GET(request: Request) {
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;

  const store = getWebhookStore();
  const webhooks = await store.list();

  return jsonOk({
    webhooks: webhooks.map(redactWebhook),
    total: webhooks.length,
  });
}

export async function POST(request: Request) {
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;

  const bodyResult = await parseJsonBody(request);
  if ('error' in bodyResult) return bodyResult.error;

  const parsed = WebhookCreateSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error.flatten());
  }

  try {
    const store = getWebhookStore();
    const webhook = await store.create(parsed.data);

    // Return full webhook INCLUDING secret on creation (only time it's visible)
    return jsonOk({
      webhook: {
        ...redactWebhook(webhook),
        secret: webhook.secret,
      },
    }, 201);
  } catch (err) {
    return jsonError(API_ERRORS.INTERNAL, {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
