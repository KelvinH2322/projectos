/**
 * GET /api/v1/webhooks/:id/deliveries — Delivery log for a webhook.
 *
 * Query params:
 *   limit?: number (default 20, max 100)
 *
 * Auth: Bearer token (API key or OAuth access token)
 */

import {
  authenticateRequest,
  jsonOk,
  jsonError,
  API_ERRORS,
} from '@/lib/api/helpers';
import { getWebhookStore } from '@/lib/webhooks/provider';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: RouteContext) {
  const authResult = await authenticateRequest(request);
  if ('error' in authResult) return authResult.error;

  const { id } = await ctx.params;
  const store = getWebhookStore();

  // Verify webhook exists
  const webhook = await store.get(id);
  if (!webhook) {
    return jsonError(API_ERRORS.NOT_FOUND, { message: `Webhook ${id} not found` });
  }

  // Parse limit from query
  const url = new URL(request.url);
  const limitParam = url.searchParams.get('limit');
  const limit = Math.min(Math.max(parseInt(limitParam ?? '20', 10) || 20, 1), 100);

  const deliveries = await store.getDeliveries(id, limit);

  return jsonOk({
    deliveries: deliveries.map((d) => ({
      id: d.id,
      webhook_id: d.webhookId,
      event_id: d.eventId,
      url: d.url,
      status_code: d.statusCode,
      success: d.success,
      response_body: d.responseBody ?? null,
      error: d.error ?? null,
      delivered_at: d.deliveredAt.toISOString(),
      duration_ms: d.durationMs,
    })),
    total: deliveries.length,
  });
}
