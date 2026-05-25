/**
 * Webhook system types for ProjectOS.
 *
 * Allows external services (n8n, Zapier, custom scripts) to subscribe
 * to ProjectOS events and receive HTTP POST callbacks.
 *
 * Events are signed with HMAC-SHA256 using a per-webhook secret,
 * so receivers can verify authenticity.
 */

import { z } from 'zod';

// ── Event types ───────────────────────────────────────────────────

export const WEBHOOK_EVENT_TYPES = [
  'violation.created',
  'violation.resolved',
  'task.created',
  'task.updated',
  'task.completed',
  'decision.proposed',
  'decision.approved',
  'decision.rejected',
  'measurement.recorded',
  'phase.changed',
  'message.posted',
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENT_TYPES)[number];

// ── Webhook registration ──────────────────────────────────────────

export const WebhookCreateSchema = z.object({
  url: z.string().url(),
  events: z.array(z.enum(WEBHOOK_EVENT_TYPES)).min(1),
  projectId: z.string().optional(), // filter to specific project, or all
  description: z.string().optional(),
});

export type WebhookCreateInput = z.infer<typeof WebhookCreateSchema>;

export interface Webhook {
  id: string;
  url: string;
  events: WebhookEventType[];
  projectId?: string; // null = all projects
  description?: string;
  secret: string; // HMAC-SHA256 signing key
  active: boolean;
  createdAt: Date;
  lastDeliveredAt?: Date;
  failCount: number; // consecutive failures
}

// ── Event payload ─────────────────────────────────────────────────

export interface WebhookEvent {
  id: string; // unique event ID
  type: WebhookEventType;
  projectId: string;
  timestamp: string; // ISO 8601
  data: Record<string, unknown>;
}

// ── Delivery log ──────────────────────────────────────────────────

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventId: string;
  url: string;
  statusCode: number | null; // null if network error
  success: boolean;
  responseBody?: string; // first 500 chars of response
  error?: string;
  deliveredAt: Date;
  durationMs: number;
}
