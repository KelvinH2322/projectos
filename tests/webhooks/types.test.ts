/**
 * Tests for webhook types — event types + Zod schema validation.
 */

import { describe, it, expect } from 'vitest';
import {
  WEBHOOK_EVENT_TYPES,
  WebhookCreateSchema,
} from '@/lib/webhooks/types';

describe('WEBHOOK_EVENT_TYPES', () => {
  it('contains 11 event types', () => {
    expect(WEBHOOK_EVENT_TYPES).toHaveLength(11);
  });

  it('includes core event types', () => {
    const types = [...WEBHOOK_EVENT_TYPES];
    expect(types).toContain('violation.created');
    expect(types).toContain('violation.resolved');
    expect(types).toContain('task.created');
    expect(types).toContain('task.updated');
    expect(types).toContain('task.completed');
    expect(types).toContain('decision.proposed');
    expect(types).toContain('decision.approved');
    expect(types).toContain('decision.rejected');
    expect(types).toContain('measurement.recorded');
    expect(types).toContain('phase.changed');
    expect(types).toContain('message.posted');
  });
});

describe('WebhookCreateSchema', () => {
  it('accepts valid input', () => {
    const result = WebhookCreateSchema.safeParse({
      url: 'https://example.com/webhook',
      events: ['task.created'],
    });
    expect(result.success).toBe(true);
  });

  it('accepts with optional fields', () => {
    const result = WebhookCreateSchema.safeParse({
      url: 'https://example.com/webhook',
      events: ['task.created', 'task.updated'],
      projectId: 'proj-123',
      description: 'My webhook',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid URL', () => {
    const result = WebhookCreateSchema.safeParse({
      url: 'not-a-url',
      events: ['task.created'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty events array', () => {
    const result = WebhookCreateSchema.safeParse({
      url: 'https://example.com/webhook',
      events: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown event types', () => {
    const result = WebhookCreateSchema.safeParse({
      url: 'https://example.com/webhook',
      events: ['unknown.event'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects missing url', () => {
    const result = WebhookCreateSchema.safeParse({
      events: ['task.created'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects missing events', () => {
    const result = WebhookCreateSchema.safeParse({
      url: 'https://example.com/webhook',
    });
    expect(result.success).toBe(false);
  });

  it('accepts multiple valid event types', () => {
    const result = WebhookCreateSchema.safeParse({
      url: 'https://example.com/webhook',
      events: [
        'task.created',
        'task.updated',
        'task.completed',
        'decision.proposed',
        'measurement.recorded',
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.events).toHaveLength(5);
    }
  });
});
