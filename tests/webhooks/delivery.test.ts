/**
 * Tests for webhook delivery — HMAC signing + verification.
 */

import { describe, it, expect } from 'vitest';
import { signPayload, verifySignature } from '@/lib/webhooks/delivery';
import { buildWebhookEvent } from '@/lib/webhooks/delivery';

describe('HMAC Signing', () => {
  const secret = 'test-secret-key-for-hmac-signing';
  const payload = JSON.stringify({ type: 'task.created', data: { id: '123' } });

  it('produces sha256= prefixed signature', () => {
    const sig = signPayload(secret, payload);
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
  });

  it('produces consistent signatures for same input', () => {
    const sig1 = signPayload(secret, payload);
    const sig2 = signPayload(secret, payload);
    expect(sig1).toBe(sig2);
  });

  it('produces different signatures for different secrets', () => {
    const sig1 = signPayload('secret-a', payload);
    const sig2 = signPayload('secret-b', payload);
    expect(sig1).not.toBe(sig2);
  });

  it('produces different signatures for different payloads', () => {
    const sig1 = signPayload(secret, '{"a":1}');
    const sig2 = signPayload(secret, '{"a":2}');
    expect(sig1).not.toBe(sig2);
  });
});

describe('verifySignature', () => {
  const secret = 'webhook-verification-secret';
  const payload = '{"event":"test"}';

  it('returns true for valid signature', () => {
    const sig = signPayload(secret, payload);
    expect(verifySignature(secret, payload, sig)).toBe(true);
  });

  it('returns false for wrong secret', () => {
    const sig = signPayload(secret, payload);
    expect(verifySignature('wrong-secret', payload, sig)).toBe(false);
  });

  it('returns false for tampered payload', () => {
    const sig = signPayload(secret, payload);
    expect(verifySignature(secret, '{"event":"tampered"}', sig)).toBe(false);
  });

  it('returns false for malformed signature', () => {
    expect(verifySignature(secret, payload, 'sha256=invalid')).toBe(false);
  });

  it('returns false for empty signature', () => {
    expect(verifySignature(secret, payload, '')).toBe(false);
  });
});

describe('buildWebhookEvent', () => {
  it('builds event with all required fields', () => {
    const event = buildWebhookEvent('task.created', 'proj-1', { task_id: '123' });

    expect(event.id).toBeDefined();
    expect(event.type).toBe('task.created');
    expect(event.projectId).toBe('proj-1');
    expect(event.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/); // ISO 8601
    expect(event.data).toEqual({ task_id: '123' });
  });

  it('generates unique event IDs', () => {
    const e1 = buildWebhookEvent('task.created', 'p1', {});
    const e2 = buildWebhookEvent('task.created', 'p1', {});
    expect(e1.id).not.toBe(e2.id);
  });
});
