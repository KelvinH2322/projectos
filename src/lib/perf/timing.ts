/**
 * Request timing utilities — measure and log API response times.
 *
 * Provides:
 *   - `withTiming()` HOF that wraps a route handler to add X-Response-Time
 *   - `RequestTimer` class for manual timing within handlers
 *   - Slow request detection (configurable threshold)
 */

import { NextResponse } from 'next/server';

const SLOW_REQUEST_THRESHOLD_MS = 1000;

// ── Request Timer ────────────────────────────────────────────────

export class RequestTimer {
  private startTime: number;
  private marks = new Map<string, number>();

  constructor() {
    this.startTime = performance.now();
  }

  /** Mark a checkpoint (e.g., "auth", "db_query", "serialize") */
  mark(label: string): void {
    this.marks.set(label, performance.now() - this.startTime);
  }

  /** Total elapsed time in milliseconds */
  get elapsed(): number {
    return performance.now() - this.startTime;
  }

  /** Get all marks as key→ms record */
  get timings(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [label, ms] of this.marks) {
      result[label] = Math.round(ms * 100) / 100;
    }
    result['total'] = Math.round(this.elapsed * 100) / 100;
    return result;
  }
}

// ── Response timing header ───────────────────────────────────────

/**
 * Add X-Response-Time header to a response.
 * Logs a warning for slow requests (>1s).
 */
export function addTimingHeaders(
  response: NextResponse,
  timer: RequestTimer,
  path: string
): NextResponse {
  const elapsed = timer.elapsed;
  response.headers.set('X-Response-Time', `${Math.round(elapsed)}ms`);

  if (elapsed > SLOW_REQUEST_THRESHOLD_MS) {
    console.warn(
      `[perf] Slow request: ${path} took ${Math.round(elapsed)}ms`,
      timer.timings
    );
  }

  return response;
}

// ── Timing wrapper HOF ──────────────────────────────────────────

type RouteHandler = (
  request: Request,
  context?: unknown
) => Promise<Response> | Response;

/**
 * Wrap a route handler to automatically add timing headers.
 *
 * Usage:
 *   export const POST = withTiming(async (request) => { ... });
 */
export function withTiming(handler: RouteHandler): RouteHandler {
  return async (request: Request, context?: unknown) => {
    const timer = new RequestTimer();

    try {
      const response = await handler(request, context);

      // Only add headers if it's a NextResponse
      if (response instanceof NextResponse) {
        const url = new URL(request.url);
        return addTimingHeaders(response, timer, `${request.method} ${url.pathname}`);
      }

      return response;
    } catch (error) {
      const elapsed = timer.elapsed;
      const url = new URL(request.url);
      console.error(
        `[perf] Request error: ${request.method} ${url.pathname} after ${Math.round(elapsed)}ms`,
        error
      );
      throw error;
    }
  };
}

// ── Stats aggregator ─────────────────────────────────────────────

interface RequestStats {
  count: number;
  totalMs: number;
  maxMs: number;
  slowCount: number;
}

const globalForStats = globalThis as unknown as {
  __projectos_requestStats?: Map<string, RequestStats>;
};

function getStatsMap(): Map<string, RequestStats> {
  if (!globalForStats.__projectos_requestStats) {
    globalForStats.__projectos_requestStats = new Map();
  }
  return globalForStats.__projectos_requestStats;
}

/**
 * Record a request timing for aggregate stats.
 */
export function recordRequestTiming(path: string, durationMs: number): void {
  const stats = getStatsMap();
  const existing = stats.get(path) ?? { count: 0, totalMs: 0, maxMs: 0, slowCount: 0 };

  existing.count++;
  existing.totalMs += durationMs;
  existing.maxMs = Math.max(existing.maxMs, durationMs);
  if (durationMs > SLOW_REQUEST_THRESHOLD_MS) {
    existing.slowCount++;
  }

  stats.set(path, existing);
}

/**
 * Get all request timing stats for diagnostics.
 */
export function getRequestStats(): Record<string, RequestStats & { avgMs: number }> {
  const stats = getStatsMap();
  const result: Record<string, RequestStats & { avgMs: number }> = {};

  for (const [path, s] of stats) {
    result[path] = {
      ...s,
      avgMs: s.count > 0 ? Math.round(s.totalMs / s.count) : 0,
    };
  }

  return result;
}
