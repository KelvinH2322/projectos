/**
 * Tests for request timing utilities.
 */

import { describe, it, expect } from 'vitest';
import { RequestTimer, recordRequestTiming, getRequestStats } from '@/lib/perf/timing';

describe('RequestTimer', () => {
  it('measures elapsed time', async () => {
    const timer = new RequestTimer();
    // Small delay to ensure non-zero elapsed
    await new Promise((r) => setTimeout(r, 10));
    expect(timer.elapsed).toBeGreaterThan(0);
  });

  it('records marks', async () => {
    const timer = new RequestTimer();
    await new Promise((r) => setTimeout(r, 5));
    timer.mark('auth');
    await new Promise((r) => setTimeout(r, 5));
    timer.mark('query');

    const timings = timer.timings;
    expect(timings.auth).toBeGreaterThan(0);
    expect(timings.query).toBeGreaterThan(timings.auth);
    expect(timings.total).toBeGreaterThan(timings.query);
  });

  it('timings include total', () => {
    const timer = new RequestTimer();
    const timings = timer.timings;
    expect(timings).toHaveProperty('total');
  });
});

describe('requestStats', () => {
  it('records and retrieves stats', () => {
    recordRequestTiming('/api/v1/test-unique-path', 50);
    recordRequestTiming('/api/v1/test-unique-path', 100);
    recordRequestTiming('/api/v1/test-unique-path', 150);

    const stats = getRequestStats();
    const entry = stats['/api/v1/test-unique-path'];
    expect(entry).toBeDefined();
    expect(entry.count).toBe(3);
    expect(entry.maxMs).toBe(150);
    expect(entry.avgMs).toBe(100); // (50+100+150)/3
    expect(entry.slowCount).toBe(0);
  });

  it('counts slow requests', () => {
    recordRequestTiming('/api/v1/slow-unique-path', 1500); // > 1000ms

    const stats = getRequestStats();
    expect(stats['/api/v1/slow-unique-path'].slowCount).toBe(1);
  });
});
