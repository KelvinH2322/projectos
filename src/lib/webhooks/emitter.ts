/**
 * Webhook Event Emitter — convenience functions for each event type.
 *
 * Called from REST API endpoints after successful writes.
 * Non-blocking: calls emitWebhookEvent which fires in the background.
 */

import { getWebhookStore } from './provider';
import { emitWebhookEvent, buildWebhookEvent } from './delivery';
import type { WebhookEventType } from './types';

/**
 * Fire-and-forget webhook emission. Catches all errors to prevent
 * webhook failures from breaking the main request flow.
 */
function emitSafe(type: WebhookEventType, projectId: string, data: Record<string, unknown>) {
  const store = getWebhookStore();
  const event = buildWebhookEvent(type, projectId, data);

  // Don't await — fire and forget
  emitWebhookEvent(store, event).catch((err) => {
    console.error(`[webhook] Failed to emit ${type}:`, err);
  });
}

// ── Typed emitters ───────────────────────────────────────────────

export function emitTaskCreated(projectId: string, task: Record<string, unknown>) {
  emitSafe('task.created', projectId, { task });
}

export function emitTaskUpdated(projectId: string, task: Record<string, unknown>) {
  emitSafe('task.updated', projectId, { task });
}

export function emitTaskCompleted(projectId: string, task: Record<string, unknown>) {
  emitSafe('task.completed', projectId, { task });
}

export function emitMessagePosted(projectId: string, message: Record<string, unknown>) {
  emitSafe('message.posted', projectId, { message });
}

export function emitMeasurementRecorded(projectId: string, measurement: Record<string, unknown>) {
  emitSafe('measurement.recorded', projectId, { measurement });
}

export function emitDecisionProposed(projectId: string, decision: Record<string, unknown>) {
  emitSafe('decision.proposed', projectId, { decision });
}

export function emitDecisionApproved(projectId: string, decision: Record<string, unknown>) {
  emitSafe('decision.approved', projectId, { decision });
}

export function emitDecisionRejected(projectId: string, decision: Record<string, unknown>) {
  emitSafe('decision.rejected', projectId, { decision });
}

export function emitViolationCreated(projectId: string, violation: Record<string, unknown>) {
  emitSafe('violation.created', projectId, { violation });
}

export function emitViolationResolved(projectId: string, violation: Record<string, unknown>) {
  emitSafe('violation.resolved', projectId, { violation });
}

export function emitPhaseChanged(projectId: string, phase: Record<string, unknown>) {
  emitSafe('phase.changed', projectId, { phase });
}
