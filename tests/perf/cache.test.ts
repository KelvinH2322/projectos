/**
 * Tests for LRU Cache with TTL.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LRUCache } from '@/lib/perf/cache';

describe('LRUCache', () => {
  let cache: LRUCache<string>;

  beforeEach(() => {
    cache = new LRUCache<string>({ maxSize: 3, ttlMs: 5000 });
  });

  // ── Basic operations ─────────────────────────────────────────

  describe('set/get', () => {
    it('stores and retrieves a value', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
    });

    it('returns undefined for missing key', () => {
      expect(cache.get('nope')).toBeUndefined();
    });

    it('overwrites existing key', () => {
      cache.set('key1', 'old');
      cache.set('key1', 'new');
      expect(cache.get('key1')).toBe('new');
      expect(cache.size).toBe(1);
    });
  });

  describe('has', () => {
    it('returns true for existing key', () => {
      cache.set('key1', 'val');
      expect(cache.has('key1')).toBe(true);
    });

    it('returns false for missing key', () => {
      expect(cache.has('nope')).toBe(false);
    });
  });

  describe('delete', () => {
    it('removes a key', () => {
      cache.set('key1', 'val');
      expect(cache.delete('key1')).toBe(true);
      expect(cache.get('key1')).toBeUndefined();
    });

    it('returns false for missing key', () => {
      expect(cache.delete('nope')).toBe(false);
    });
  });

  describe('clear', () => {
    it('removes all entries', () => {
      cache.set('a', '1');
      cache.set('b', '2');
      cache.clear();
      expect(cache.size).toBe(0);
    });
  });

  // ── LRU eviction ─────────────────────────────────────────────

  describe('LRU eviction', () => {
    it('evicts least recently used when at capacity', () => {
      cache.set('a', '1');
      cache.set('b', '2');
      cache.set('c', '3');
      // Cache is full (maxSize=3). Adding 'd' should evict 'a'
      cache.set('d', '4');

      expect(cache.get('a')).toBeUndefined(); // evicted
      expect(cache.get('b')).toBe('2');
      expect(cache.get('c')).toBe('3');
      expect(cache.get('d')).toBe('4');
    });

    it('accessing a key moves it to most recently used', () => {
      cache.set('a', '1');
      cache.set('b', '2');
      cache.set('c', '3');

      // Access 'a' — moves it to MRU
      cache.get('a');

      // Now 'b' is LRU
      cache.set('d', '4');
      expect(cache.get('b')).toBeUndefined(); // evicted
      expect(cache.get('a')).toBe('1'); // still alive
    });
  });

  // ── TTL expiration ────────────────────────────────────────────

  describe('TTL expiration', () => {
    it('expires entries after TTL', () => {
      vi.useFakeTimers();

      cache.set('key1', 'val');
      expect(cache.get('key1')).toBe('val');

      // Advance past TTL
      vi.advanceTimersByTime(6000); // 6s > 5s TTL

      expect(cache.get('key1')).toBeUndefined();

      vi.useRealTimers();
    });

    it('returns value before TTL expires', () => {
      vi.useFakeTimers();

      cache.set('key1', 'val');
      vi.advanceTimersByTime(3000); // 3s < 5s TTL

      expect(cache.get('key1')).toBe('val');

      vi.useRealTimers();
    });

    it('has() returns false for expired entry', () => {
      vi.useFakeTimers();

      cache.set('key1', 'val');
      vi.advanceTimersByTime(6000);

      expect(cache.has('key1')).toBe(false);

      vi.useRealTimers();
    });

    it('supports per-entry custom TTL', () => {
      vi.useFakeTimers();

      cache.set('short', 'val', 1000); // 1s TTL
      cache.set('long', 'val', 10000); // 10s TTL

      vi.advanceTimersByTime(2000); // 2s

      expect(cache.get('short')).toBeUndefined(); // expired
      expect(cache.get('long')).toBe('val'); // still alive

      vi.useRealTimers();
    });
  });

  // ── Prune ─────────────────────────────────────────────────────

  describe('prune', () => {
    it('removes expired entries', () => {
      vi.useFakeTimers();

      cache.set('a', '1');
      cache.set('b', '2');
      vi.advanceTimersByTime(6000); // Both expired
      cache.set('c', '3'); // Fresh

      const pruned = cache.prune();
      expect(pruned).toBe(2);
      expect(cache.size).toBe(1);
      expect(cache.get('c')).toBe('3');

      vi.useRealTimers();
    });
  });

  // ── Stats ─────────────────────────────────────────────────────

  describe('stats', () => {
    it('tracks hits and misses', () => {
      cache.set('a', '1');

      cache.get('a'); // hit
      cache.get('a'); // hit
      cache.get('b'); // miss

      const stats = cache.stats;
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(1);
      expect(stats.hitRate).toBeCloseTo(2 / 3);
      expect(stats.size).toBe(1);
      expect(stats.maxSize).toBe(3);
    });

    it('resetStats clears counters', () => {
      cache.set('a', '1');
      cache.get('a');
      cache.get('b');

      cache.resetStats();
      expect(cache.stats.hits).toBe(0);
      expect(cache.stats.misses).toBe(0);
    });

    it('reports 0 hit rate with no requests', () => {
      expect(cache.stats.hitRate).toBe(0);
    });
  });
});
