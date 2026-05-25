/**
 * Webhook delivery — HMAC-SHA256 signing + HTTP POST with retry.
 *
 * Each webhook event is signed with the webhook's secret key:
 *   X-ProjectOS-Signature: sha256=<hex-encoded HMAC>
 *   X-ProjectOS-Event: <event type>
 *   X-ProjectOS-Delivery: <delivery ID>
 *
 * Receivers verify with:
 *   crypto.timingSafeEqual(
 *     hmac(secret, body),
 *     Buffer.from(signatureHeader.replace('sha256=', ''), 'hex')
 *   )
 *
 * Retry: 3 attempts with exponential backoff (1s, 4s, 16s).
 * Auto-disable: handled by WebhookStore.logDelivery after 10 consecutive failures.
 */

import crypto from 'crypto';
import type { WebhookEvent, WebhookDelivery, Webhook } from './types';
import type { WebhookStore } from './store';

// ── HMAC Signing ─────────────────────────────────────────────────

export function signPayload(secret: string, payload: string): string {
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(payload);
  return `sha256=${hmac.digest('hex')}`;
}

export function verifySignature(
  secret: string,
  payload: string,
  signature: string
): boolean {
  const expected = signPayload(secret, payload);
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(expected),
    Buffer.from(signature)
  );
}

// ── Delivery ─────────────────────────────────────────────────────

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;
const RESPONSE_BODY_MAX = 500;

interface DeliveryResult {
  success: boolean;
  statusCode: number | null;
  responseBody?: string;
  error?: string;
  durationMs: number;
}

/**
 * Deliver a single event to a single webhook. Retries on failure.
 */
async function deliverToWebhook(
  webhook: Webhook,
  event: WebhookEvent
): Promise<DeliveryResult> {
  const payload = JSON.stringify(event);
  const signature = signPayload(webhook.secret, payload);
  const deliveryId = crypto.randomUUID();

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      // Exponential backoff: 1s, 4s, 16s
      const delay = BASE_DELAY_MS * Math.pow(4, attempt - 1);
      await sleep(delay);
    }

    const startTime = Date.now();
    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-ProjectOS-Signature': signature,
          'X-ProjectOS-Event': event.type,
          'X-ProjectOS-Delivery': deliveryId,
          'User-Agent': 'ProjectOS-Webhook/1.0',
        },
        body: payload,
        signal: AbortSignal.timeout(10_000), // 10s timeout per attempt
      });

      const durationMs = Date.now() - startTime;
      const responseBody = await response.text().catch(() => '');

      if (response.ok) {
        return {
          success: true,
          statusCode: response.status,
          responseBody: responseBody.slice(0, RESPONSE_BODY_MAX),
          durationMs,
        };
      }

      // Non-retryable status codes
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        return {
          success: false,
          statusCode: response.status,
          responseBody: responseBody.slice(0, RESPONSE_BODY_MAX),
          durationMs,
        };
      }

      // 5xx or 429 — retry
      if (attempt === MAX_RETRIES - 1) {
        return {
          success: false,
          statusCode: response.status,
          responseBody: responseBody.slice(0, RESPONSE_BODY_MAX),
          durationMs,
        };
      }
    } catch (err) {
      const durationMs = Date.now() - startTime;
      if (attempt === MAX_RETRIES - 1) {
        return {
          success: false,
          statusCode: null,
          error: err instanceof Error ? err.message : String(err),
          durationMs,
        };
      }
    }
  }

  // Should never reach here, but TypeScript needs it
  return { success: false, statusCode: null, error: 'Max retries exceeded', durationMs: 0 };
}

// ── Public API ───────────────────────────────────────────────────

/**
 * Emit an event to all matching webhooks. Non-blocking — returns immediately.
 * Deliveries are logged to the store.
 */
export async function emitWebhookEvent(
  store: WebhookStore,
  event: WebhookEvent
): Promise<void> {
  const webhooks = await store.findByEvent(event.type, event.projectId);
  if (webhooks.length === 0) return;

  // Deliver to all matching webhooks in parallel (fire-and-forget)
  const deliveries = webhooks.map(async (webhook) => {
    const result = await deliverToWebhook(webhook, event);

    const delivery: WebhookDelivery = {
      id: crypto.randomUUID(),
      webhookId: webhook.id,
      eventId: event.id,
      url: webhook.url,
      statusCode: result.statusCode,
      success: result.success,
      responseBody: result.responseBody,
      error: result.error,
      deliveredAt: new Date(),
      durationMs: result.durationMs,
    };

    await store.logDelivery(delivery);
  });

  // Wait for all deliveries (for logging), but don't block the caller
  await Promise.allSettled(deliveries);
}

/**
 * Build a WebhookEvent from common parameters.
 */
export function buildWebhookEvent(
  type: WebhookEvent['type'],
  projectId: string,
  data: Record<string, unknown>
): WebhookEvent {
  return {
    id: crypto.randomUUID(),
    type,
    projectId,
    timestamp: new Date().toISOString(),
    data,
  };
}

// ── Helpers ──────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
