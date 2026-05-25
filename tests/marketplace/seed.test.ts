/**
 * Tests for marketplace seed data.
 */

import { describe, it, expect } from 'vitest';
import { InMemoryMarketplaceStore } from '@/lib/marketplace/store';
import { seedMarketplace } from '@/lib/marketplace/seed';

describe('seedMarketplace', () => {
  it('seeds 12 role templates', () => {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    expect(store._count).toBe(12);
  });

  it('includes official templates', async () => {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    const { items } = await store.list({ official: true });
    expect(items.length).toBeGreaterThanOrEqual(2);
  });

  it('includes community templates', async () => {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    const { items } = await store.list({ official: false });
    expect(items.length).toBeGreaterThanOrEqual(10);
  });

  it('all templates have install counts', async () => {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    const { items } = await store.list({ limit: 50 });
    for (const item of items) {
      expect(item.installCount).toBeGreaterThan(0);
    }
  });

  it('pmo-advisor is the most popular', async () => {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    const { items } = await store.list({ sortBy: 'popular', limit: 1 });
    expect(items[0].slug).toBe('pmo-advisor');
  });

  it('covers multiple categories', async () => {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    const { items } = await store.list({ limit: 50 });
    const categories = new Set(items.map((i) => i.category));
    expect(categories.size).toBeGreaterThanOrEqual(6);
  });

  it('all templates have valid permissions', async () => {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    const { items } = await store.list({ limit: 50 });
    for (const item of items) {
      expect(item.permissions.length).toBeGreaterThan(0);
      expect(item.allowedTools.length).toBeGreaterThan(0);
      // All permissions should be in resource:action format
      for (const p of item.permissions) {
        expect(p).toMatch(/^[a-z]+:[a-z_]+$/);
      }
    }
  });
});
