/**
 * Tests for InMemoryMarketplaceStore.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryMarketplaceStore } from '@/lib/marketplace/store';
import type { RoleTemplateCreateInput } from '@/lib/marketplace/types';

const VALID_INPUT: RoleTemplateCreateInput = {
  slug: 'test-role',
  name: 'Test Role',
  summary: 'A test role for unit testing purposes.',
  description: 'Full description of the test role for the marketplace.',
  category: 'general',
  tags: ['test', 'demo'],
  author: 'Tester',
  version: '1.0.0',
  icon: '🧪',
  permissions: ['projects:read', 'tasks:read'],
  allowedTools: ['post_message'],
  allowedResources: ['projectos://projects/{id}/state'],
};

describe('InMemoryMarketplaceStore', () => {
  let store: InMemoryMarketplaceStore;

  beforeEach(() => {
    store = new InMemoryMarketplaceStore();
  });

  // ── CRUD ─────────────────────────────────────────────────────

  describe('create', () => {
    it('creates a role template', async () => {
      const result = await store.create(VALID_INPUT);
      expect(result.slug).toBe('test-role');
      expect(result.name).toBe('Test Role');
      expect(result.installCount).toBe(0);
      expect(result.official).toBe(false);
      expect(result.createdAt).toBeInstanceOf(Date);
    });

    it('rejects duplicate slugs', async () => {
      await store.create(VALID_INPUT);
      await expect(store.create(VALID_INPUT)).rejects.toThrow('already exists');
    });
  });

  describe('get', () => {
    it('returns template by slug', async () => {
      await store.create(VALID_INPUT);
      const found = await store.get('test-role');
      expect(found).not.toBeNull();
      expect(found!.name).toBe('Test Role');
    });

    it('returns null for unknown slug', async () => {
      expect(await store.get('nonexistent')).toBeNull();
    });
  });

  describe('update', () => {
    it('patches template fields', async () => {
      await store.create(VALID_INPUT);
      const updated = await store.update('test-role', {
        name: 'Updated Role',
        version: '1.1.0',
      });
      expect(updated).not.toBeNull();
      expect(updated!.name).toBe('Updated Role');
      expect(updated!.version).toBe('1.1.0');
    });

    it('returns null for unknown slug', async () => {
      expect(await store.update('nope', { name: 'x' })).toBeNull();
    });
  });

  describe('delete', () => {
    it('removes template', async () => {
      await store.create(VALID_INPUT);
      expect(await store.delete('test-role')).toBe(true);
      expect(await store.get('test-role')).toBeNull();
    });

    it('returns false for unknown slug', async () => {
      expect(await store.delete('nope')).toBe(false);
    });
  });

  // ── List + Search ────────────────────────────────────────────

  describe('list', () => {
    beforeEach(async () => {
      await store.create({
        ...VALID_INPUT,
        slug: 'alpha-role',
        name: 'Alpha Role',
        category: 'governance',
        tags: ['governance', 'advisor'],
      });
      await store.create({
        ...VALID_INPUT,
        slug: 'beta-role',
        name: 'Beta Role',
        category: 'engineering',
        tags: ['code', 'review'],
      });
      await store.create({
        ...VALID_INPUT,
        slug: 'gamma-role',
        name: 'Gamma Security',
        category: 'security',
        tags: ['security', 'audit'],
      });
    });

    it('returns all templates', async () => {
      const { items, total } = await store.list();
      expect(total).toBe(3);
      expect(items).toHaveLength(3);
    });

    it('filters by category', async () => {
      const { items, total } = await store.list({ category: 'security' });
      expect(total).toBe(1);
      expect(items[0].slug).toBe('gamma-role');
    });

    it('searches by name', async () => {
      const { items } = await store.list({ query: 'alpha' });
      expect(items).toHaveLength(1);
      expect(items[0].slug).toBe('alpha-role');
    });

    it('searches by tag', async () => {
      const { items } = await store.list({ query: 'security' });
      expect(items).toHaveLength(1);
      expect(items[0].slug).toBe('gamma-role');
    });

    it('filters by tags array', async () => {
      const { items } = await store.list({ tags: ['code'] });
      expect(items).toHaveLength(1);
      expect(items[0].slug).toBe('beta-role');
    });

    it('sorts by name', async () => {
      const { items } = await store.list({ sortBy: 'name' });
      expect(items.map((i) => i.slug)).toEqual(['alpha-role', 'beta-role', 'gamma-role']);
    });

    it('paginates with limit + offset', async () => {
      const { items } = await store.list({ sortBy: 'name', limit: 2, offset: 1 });
      expect(items).toHaveLength(2);
      expect(items[0].slug).toBe('beta-role');
    });

    it('returns empty for no matches', async () => {
      const { items, total } = await store.list({ query: 'nonexistent' });
      expect(items).toHaveLength(0);
      expect(total).toBe(0);
    });
  });

  // ── Install count ────────────────────────────────────────────

  describe('incrementInstallCount', () => {
    it('increments and returns new count', async () => {
      await store.create(VALID_INPUT);
      expect(await store.incrementInstallCount('test-role')).toBe(1);
      expect(await store.incrementInstallCount('test-role')).toBe(2);

      const role = await store.get('test-role');
      expect(role!.installCount).toBe(2);
    });

    it('throws for unknown slug', async () => {
      await expect(store.incrementInstallCount('nope')).rejects.toThrow('not found');
    });
  });

  // ── _count helper ────────────────────────────────────────────

  describe('_count', () => {
    it('reports correct count', async () => {
      expect(store._count).toBe(0);
      await store.create(VALID_INPUT);
      expect(store._count).toBe(1);
    });
  });
});
