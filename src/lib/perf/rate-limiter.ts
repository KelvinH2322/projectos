/**
 * Token Bucket Rate Limiter — per-identity request throttling.
 *
 * Each identity (API key or OAuth token holder) gets a bucket with
 * configurable capacity and refill rate. When the bucket is empty,
 * requests are rejected with 429 Too Many Requests + Retry-After header.
 *
 * Tiers:
 *   - default: 60 req/min (1 req/s sustained)
 *   - api: 120 req/min (2 req/s sustained)
 *   - webhook: 30 req/min (0.5 req/s sustained)
 */

export interface RateLimitConfig {
  /** Maximum tokens in the bucket */
  capacity: number;
  /** Tokens added per second */
  refillRate: number;
}

export interface RateLimitResult {
  allowed: boolean;
  /** Remaining tokens after this request */
  remaining: number;
  /** Total capacity */
  limit: number;
  /** Seconds until next token is available (if denied) */
  retryAfter: number;
  /** Unix timestamp when bucket fully refills */
  resetAt: number;
}

interface Bucket {
  tokens: number;
  lastRefill: number;
}

// ── Preset tiers ─────────────────────────────────────────────────

export const RATE_LIMIT_TIERS: Record<string, RateLimitConfig> = {
  default: { capacity: 60, refillRate: 1 },
  api: { capacity: 120, refillRate: 2 },
  webhook: { capacity: 30, refillRate: 0.5 },
};

// ── Rate Limiter ─────────────────────────────────────────────────

export class RateLimiter {
  private buckets = new Map<string, Bucket>();
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig = RATE_LIMIT_TIERS.default) {
    this.config = config;
  }

  /**
   * Check if a request from the given identity is allowed.
   * Consumes one token if allowed.
   */
  check(identityId: string): RateLimitResult {
    const now = Date.now() / 1000; // seconds
    let bucket = this.buckets.get(identityId);

    if (!bucket) {
      bucket = { tokens: this.config.capacity, lastRefill: now };
      this.buckets.set(identityId, bucket);
    }

    // Refill tokens based on elapsed time
    const elapsed = now - bucket.lastRefill;
    const refilled = elapsed * this.config.refillRate;
    bucket.tokens = Math.min(this.config.capacity, bucket.tokens + refilled);
    bucket.lastRefill = now;

    const resetAt = now + (this.config.capacity - bucket.tokens) / this.config.refillRate;

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return {
        allowed: true,
        remaining: Math.floor(bucket.tokens),
        limit: this.config.capacity,
        retryAfter: 0,
        resetAt: Math.ceil(resetAt),
      };
    }

    // Denied — calculate retry-after
    const retryAfter = Math.ceil((1 - bucket.tokens) / this.config.refillRate);
    return {
      allowed: false,
      remaining: 0,
      limit: this.config.capacity,
      retryAfter,
      resetAt: Math.ceil(resetAt),
    };
  }

  /**
   * Reset a specific identity's bucket (e.g., after admin action).
   */
  reset(identityId: string): void {
    this.buckets.delete(identityId);
  }

  /**
   * Prune expired buckets (those that are full and idle).
   * Call periodically to prevent memory leaks from abandoned identities.
   */
  prune(maxIdleSeconds = 300): number {
    const now = Date.now() / 1000;
    let pruned = 0;

    for (const [id, bucket] of this.buckets) {
      const elapsed = now - bucket.lastRefill;
      const wouldBeFull = bucket.tokens + elapsed * this.config.refillRate >= this.config.capacity;
      if (wouldBeFull && elapsed > maxIdleSeconds) {
        this.buckets.delete(id);
        pruned++;
      }
    }

    return pruned;
  }

  /** Number of tracked identities (for diagnostics) */
  get size(): number {
    return this.buckets.size;
  }
}

// ── Singleton instances ──────────────────────────────────────────

const globalForRateLimit = globalThis as unknown as {
  __projectos_rateLimiters?: Map<string, RateLimiter>;
};

export function getRateLimiter(tier: string = 'default'): RateLimiter {
  if (!globalForRateLimit.__projectos_rateLimiters) {
    globalForRateLimit.__projectos_rateLimiters = new Map();
  }

  let limiter = globalForRateLimit.__projectos_rateLimiters.get(tier);
  if (!limiter) {
    const config = RATE_LIMIT_TIERS[tier] ?? RATE_LIMIT_TIERS.default;
    limiter = new RateLimiter(config);
    globalForRateLimit.__projectos_rateLimiters.set(tier, limiter);
  }

  return limiter;
}
