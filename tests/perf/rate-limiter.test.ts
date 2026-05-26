/**
 * Tests for token bucket rate limiter.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RateLimiter, RATE_LIMIT_TIERS } from '@/lib/perf/rate-limiter';

describe('RateLimiter', () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    limiter = new RateLimiter({ capacity: 5, refillRate: 1 }); // 5 tokens, 1/s
  });

  it('allows requests within capacity', () => {
    for (let i = 0; i < 5; i++) {
      const result = limiter.check('user-1');
      expect(result.allowed).toBe(true);
    }
  });

  it('denies requests when bucket is empty', () => {
    // Exhaust bucket
    for (let i = 0; i < 5; i++) {
      limiter.check('user-1');
    }
    // 6th request should be denied
    const result = limiter.check('user-1');
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfter).toBeGreaterThan(0);
  });

  it('shows correct remaining count', () => {
    const r1 = limiter.check('user-1');
    expect(r1.remaining).toBe(4); // 5 - 1 = 4

    const r2 = limiter.check('user-1');
    expect(r2.remaining).toBe(3);
  });

  it('reports correct limit', () => {
    const result = limiter.check('user-1');
    expect(result.limit).toBe(5);
  });

  it('tracks separate buckets per identity', () => {
    // Exhaust user-1
    for (let i = 0; i < 5; i++) {
      limiter.check('user-1');
    }
    expect(limiter.check('user-1').allowed).toBe(false);

    // user-2 should still have full bucket
    expect(limiter.check('user-2').allowed).toBe(true);
  });

  it('refills tokens over time', () => {
    // Exhaust bucket
    for (let i = 0; i < 5; i++) {
      limiter.check('user-1');
    }
    expect(limiter.check('user-1').allowed).toBe(false);

    // Advance time by 2 seconds (should refill 2 tokens)
    vi.useFakeTimers();
    vi.advanceTimersByTime(2000);

    const result = limiter.check('user-1');
    expect(result.allowed).toBe(true);

    vi.useRealTimers();
  });

  it('does not exceed capacity on refill', () => {
    vi.useFakeTimers();

    // Use 1 token
    limiter.check('user-1');

    // Wait 100 seconds (should be way more than capacity)
    vi.advanceTimersByTime(100_000);

    // First request should succeed
    const r = limiter.check('user-1');
    expect(r.allowed).toBe(true);
    // Remaining should not exceed capacity - 1
    expect(r.remaining).toBeLessThanOrEqual(4);

    vi.useRealTimers();
  });

  it('reset clears a bucket', () => {
    for (let i = 0; i < 5; i++) {
      limiter.check('user-1');
    }
    expect(limiter.check('user-1').allowed).toBe(false);

    limiter.reset('user-1');
    expect(limiter.check('user-1').allowed).toBe(true);
  });

  it('prune removes idle full buckets', () => {
    vi.useFakeTimers();

    limiter.check('user-1');
    limiter.check('user-2');
    expect(limiter.size).toBe(2);

    // Advance time past idle threshold
    vi.advanceTimersByTime(400_000); // 400s > 300s default

    const pruned = limiter.prune();
    expect(pruned).toBe(2);
    expect(limiter.size).toBe(0);

    vi.useRealTimers();
  });

  it('prune keeps recently active buckets', () => {
    vi.useFakeTimers();

    limiter.check('user-1');

    // Only 10 seconds — still active
    vi.advanceTimersByTime(10_000);

    const pruned = limiter.prune();
    expect(pruned).toBe(0);
    expect(limiter.size).toBe(1);

    vi.useRealTimers();
  });
});

describe('RATE_LIMIT_TIERS', () => {
  it('defines default tier', () => {
    expect(RATE_LIMIT_TIERS.default).toBeDefined();
    expect(RATE_LIMIT_TIERS.default.capacity).toBe(60);
  });

  it('defines api tier', () => {
    expect(RATE_LIMIT_TIERS.api).toBeDefined();
    expect(RATE_LIMIT_TIERS.api.capacity).toBe(120);
  });

  it('defines webhook tier', () => {
    expect(RATE_LIMIT_TIERS.webhook).toBeDefined();
    expect(RATE_LIMIT_TIERS.webhook.capacity).toBe(30);
  });
});
