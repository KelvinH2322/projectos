/**
 * Tests for InMemoryWebhookStore.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryWebhookStore } from '@/lib/webhooks/store';
import type { WebhookDelivery } from '@/lib/webhooks/types';

describe('InMemoryWebhookStore', () => {
  let store: InMemoryWebhookStore;

  beforeEach(() => {
    store = new InMemoryWebhookStore();
  });

  // ── CRUD ─────────────────────────────────────────────────────

  describe('create', () => {
    it('creates a webhook with generated id and secret', async () => {
      const webhook = await store.create({
        url: 'https://example.com/hook',
        events: ['task.created'],
      });

      expect(webhook.id).toBeDefined();
      expect(webhook.url).toBe('https://example.com/hook');
      expect(webhook.events).toEqual(['task.created']);
      expect(webhook.secret).toHaveLength(64); // 32 bytes hex
      expect(webhook.active).toBe(true);
      expect(webhook.failCount).toBe(0);
      expect(webhook.createdAt).toBeInstanceOf(Date);
    });

    it('creates with optional projectId and description', async () => {
      const webhook = await store.create({
        url: 'https://example.com/hook',
        events: ['task.created', 'task.updated'],
        projectId: 'proj-123',
        description: 'CI/CD notifications',
      });

      expect(webhook.projectId).toBe('proj-123');
      expect(webhook.description).toBe('CI/CD notifications');
      expect(webhook.events).toHaveLength(2);
    });
  });

  describe('get', () => {
    it('returns webhook by id', async () => {
      const created = await store.create({
        url: 'https://example.com/hook',
        events: ['task.created'],
      });

      const found = await store.get(created.id);
      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
    });

    it('returns null for unknown id', async () => {
      expect(await store.get('nonexistent')).toBeNull();
    });
  });

  describe('list', () => {
    it('returns all webhooks', async () => {
      await store.create({ url: 'https://a.com', events: ['task.created'] });
      await store.create({ url: 'https://b.com', events: ['task.updated'] });

      const all = await store.list();
      expect(all).toHaveLength(2);
    });

    it('returns empty array when no webhooks', async () => {
      expect(await store.list()).toEqual([]);
    });
  });

  describe('update', () => {
    it('patches webhook fields', async () => {
      const wh = await store.create({
        url: 'https://old.com',
        events: ['task.created'],
      });

      const updated = await store.update(wh.id, {
        url: 'https://new.com',
        active: false,
        description: 'Updated',
      });

      expect(updated).not.toBeNull();
      expect(updated!.url).toBe('https://new.com');
      expect(updated!.active).toBe(false);
      expect(updated!.description).toBe('Updated');
    });

    it('returns null for unknown id', async () => {
      expect(await store.update('nope', { active: false })).toBeNull();
    });
  });

  describe('delete', () => {
    it('removes webhook and returns true', async () => {
      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });

      expect(await store.delete(wh.id)).toBe(true);
      expect(await store.get(wh.id)).toBeNull();
    });

    it('returns false for unknown id', async () => {
      expect(await store.delete('nope')).toBe(false);
    });
  });

  // ── findByEvent ──────────────────────────────────────────────

  describe('findByEvent', () => {
    it('finds webhooks matching event type', async () => {
      await store.create({ url: 'https://a.com', events: ['task.created', 'task.updated'] });
      await store.create({ url: 'https://b.com', events: ['decision.proposed'] });

      const matches = await store.findByEvent('task.created', 'proj-1');
      expect(matches).toHaveLength(1);
      expect(matches[0].url).toBe('https://a.com');
    });

    it('excludes inactive webhooks', async () => {
      const wh = await store.create({ url: 'https://a.com', events: ['task.created'] });
      await store.update(wh.id, { active: false });

      expect(await store.findByEvent('task.created', 'proj-1')).toHaveLength(0);
    });

    it('filters by projectId when set', async () => {
      await store.create({
        url: 'https://a.com',
        events: ['task.created'],
        projectId: 'proj-1',
      });
      await store.create({
        url: 'https://b.com',
        events: ['task.created'],
        projectId: 'proj-2',
      });

      const matches = await store.findByEvent('task.created', 'proj-1');
      expect(matches).toHaveLength(1);
      expect(matches[0].url).toBe('https://a.com');
    });

    it('includes webhooks with no projectId (global)', async () => {
      await store.create({
        url: 'https://global.com',
        events: ['task.created'],
        // no projectId = global
      });

      const matches = await store.findByEvent('task.created', 'any-project');
      expect(matches).toHaveLength(1);
    });
  });

  // ── Delivery logging ─────────────────────────────────────────

  describe('logDelivery', () => {
    it('records delivery and updates lastDeliveredAt', async () => {
      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });

      const delivery: WebhookDelivery = {
        id: 'del-1',
        webhookId: wh.id,
        eventId: 'evt-1',
        url: wh.url,
        statusCode: 200,
        success: true,
        deliveredAt: new Date(),
        durationMs: 50,
      };

      await store.logDelivery(delivery);

      const updated = await store.get(wh.id);
      expect(updated!.lastDeliveredAt).toEqual(delivery.deliveredAt);
      expect(updated!.failCount).toBe(0);
    });

    it('increments failCount on failure', async () => {
      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });

      await store.logDelivery({
        id: 'del-1',
        webhookId: wh.id,
        eventId: 'evt-1',
        url: wh.url,
        statusCode: 500,
        success: false,
        deliveredAt: new Date(),
        durationMs: 100,
      });

      expect((await store.get(wh.id))!.failCount).toBe(1);
    });

    it('resets failCount on success', async () => {
      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });

      // 3 failures
      for (let i = 0; i < 3; i++) {
        await store.logDelivery({
          id: `del-fail-${i}`,
          webhookId: wh.id,
          eventId: `evt-${i}`,
          url: wh.url,
          statusCode: 500,
          success: false,
          deliveredAt: new Date(),
          durationMs: 100,
        });
      }
      expect((await store.get(wh.id))!.failCount).toBe(3);

      // 1 success resets
      await store.logDelivery({
        id: 'del-ok',
        webhookId: wh.id,
        eventId: 'evt-ok',
        url: wh.url,
        statusCode: 200,
        success: true,
        deliveredAt: new Date(),
        durationMs: 50,
      });
      expect((await store.get(wh.id))!.failCount).toBe(0);
    });

    it('auto-disables webhook after 10 consecutive failures', async () => {
      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });

      for (let i = 0; i < 10; i++) {
        await store.logDelivery({
          id: `del-${i}`,
          webhookId: wh.id,
          eventId: `evt-${i}`,
          url: wh.url,
          statusCode: 500,
          success: false,
          deliveredAt: new Date(),
          durationMs: 100,
        });
      }

      const disabled = await store.get(wh.id);
      expect(disabled!.active).toBe(false);
      expect(disabled!.failCount).toBe(10);
    });
  });

  describe('getDeliveries', () => {
    it('returns deliveries for a webhook', async () => {
      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });

      for (let i = 0; i < 5; i++) {
        await store.logDelivery({
          id: `del-${i}`,
          webhookId: wh.id,
          eventId: `evt-${i}`,
          url: wh.url,
          statusCode: 200,
          success: true,
          deliveredAt: new Date(),
          durationMs: 50,
        });
      }

      const deliveries = await store.getDeliveries(wh.id);
      expect(deliveries).toHaveLength(5);
    });

    it('respects limit parameter', async () => {
      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });

      for (let i = 0; i < 10; i++) {
        await store.logDelivery({
          id: `del-${i}`,
          webhookId: wh.id,
          eventId: `evt-${i}`,
          url: wh.url,
          statusCode: 200,
          success: true,
          deliveredAt: new Date(),
          durationMs: 50,
        });
      }

      const deliveries = await store.getDeliveries(wh.id, 3);
      expect(deliveries).toHaveLength(3);
    });

    it('returns empty for unknown webhook', async () => {
      expect(await store.getDeliveries('nope')).toEqual([]);
    });
  });

  // ── Test helper ──────────────────────────────────────────────

  describe('_counts', () => {
    it('reports correct counts', async () => {
      expect(store._counts).toEqual({ webhooks: 0, deliveries: 0 });

      const wh = await store.create({
        url: 'https://example.com',
        events: ['task.created'],
      });
      await store.logDelivery({
        id: 'del-1',
        webhookId: wh.id,
        eventId: 'evt-1',
        url: wh.url,
        statusCode: 200,
        success: true,
        deliveredAt: new Date(),
        durationMs: 50,
      });

      expect(store._counts).toEqual({ webhooks: 1, deliveries: 1 });
    });
  });
});
