/**
 * LRU Cache with TTL — generic in-memory cache for hot paths.
 *
 * Features:
 *   - TTL-based expiration (per entry)
 *   - LRU eviction when capacity is reached
 *   - Hit/miss stats for diagnostics
 *   - Type-safe get/set
 *
 * Usage:
 *   const cache = new LRUCache<ProjectState>({ maxSize: 100, ttlMs: 60_000 });
 *   cache.set('proj-1', state);
 *   const hit = cache.get('proj-1'); // ProjectState | undefined
 */

export interface CacheConfig {
  /** Maximum number of entries */
  maxSize: number;
  /** Time-to-live in milliseconds (per entry) */
  ttlMs: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  maxSize: number;
  hitRate: number;
}

export class LRUCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private readonly maxSize: number;
  private readonly ttlMs: number;
  private hits = 0;
  private misses = 0;

  constructor(config: CacheConfig) {
    this.maxSize = config.maxSize;
    this.ttlMs = config.ttlMs;
  }

  /**
   * Get a value from the cache. Returns undefined on miss or expiration.
   * Moves the entry to "most recently used" on hit.
   */
  get(key: string): T | undefined {
    const entry = this.cache.get(key);

    if (!entry) {
      this.misses++;
      return undefined;
    }

    // Check TTL
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.misses++;
      return undefined;
    }

    // Move to end (most recently used) — Map preserves insertion order
    this.cache.delete(key);
    this.cache.set(key, entry);

    this.hits++;
    return entry.value;
  }

  /**
   * Set a value in the cache. Evicts LRU entry if at capacity.
   */
  set(key: string, value: T, ttlMs?: number): void {
    // Delete existing entry first (to update position)
    this.cache.delete(key);

    // Evict LRU entries if at capacity
    while (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      } else {
        break;
      }
    }

    this.cache.set(key, {
      value,
      expiresAt: Date.now() + (ttlMs ?? this.ttlMs),
    });
  }

  /**
   * Check if a key exists and is not expired.
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  /**
   * Delete a specific entry.
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all entries.
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Remove all expired entries.
   */
  prune(): number {
    const now = Date.now();
    let pruned = 0;
    for (const [key, entry] of this.cache) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        pruned++;
      }
    }
    return pruned;
  }

  /**
   * Get cache diagnostics.
   */
  get stats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }

  /**
   * Reset hit/miss counters.
   */
  resetStats(): void {
    this.hits = 0;
    this.misses = 0;
  }

  /** Current number of entries */
  get size(): number {
    return this.cache.size;
  }
}

// ── Singleton caches ─────────────────────────────────────────────

const globalForCache = globalThis as unknown as {
  __projectos_caches?: Map<string, LRUCache<unknown>>;
};

/**
 * Get or create a named cache instance.
 */
export function getCache<T>(name: string, config: CacheConfig): LRUCache<T> {
  if (!globalForCache.__projectos_caches) {
    globalForCache.__projectos_caches = new Map();
  }

  let cache = globalForCache.__projectos_caches.get(name);
  if (!cache) {
    cache = new LRUCache<unknown>(config);
    globalForCache.__projectos_caches.set(name, cache);
  }

  return cache as LRUCache<T>;
}

/**
 * Get all cache stats for diagnostics.
 */
export function getAllCacheStats(): Record<string, CacheStats> {
  if (!globalForCache.__projectos_caches) return {};

  const stats: Record<string, CacheStats> = {};
  for (const [name, cache] of globalForCache.__projectos_caches) {
    stats[name] = cache.stats;
  }
  return stats;
}
