/**
 * Health check endpoint with comprehensive diagnostics.
 *
 * GET /api/health → { status, version, uptime, checks, perf }
 *
 * Supports:
 *   - ?verbose=true — include cache stats, rate limiter info, request timing
 *   - Kubernetes-compatible: 200 = healthy, 503 = degraded
 */

import { NextResponse } from 'next/server';
import { hasDb, getDb } from '@/lib/db';
import { sql } from 'drizzle-orm';
import { getAllCacheStats } from '@/lib/perf/cache';
import { getRequestStats } from '@/lib/perf/timing';
import { getRateLimiter } from '@/lib/perf/rate-limiter';

export const dynamic = 'force-dynamic';

// Track startup time for uptime calculation
const globalForHealth = globalThis as unknown as { __projectos_startedAt?: number };
if (!globalForHealth.__projectos_startedAt) {
  globalForHealth.__projectos_startedAt = Date.now();
}

export async function GET(request: Request) {
  const startedAt = Date.now();
  const url = new URL(request.url);
  const verbose = url.searchParams.get('verbose') === 'true';

  // ── Database check ─────────────────────────────────────────────
  let dbOk = false;
  let dbLatencyMs: number | null = null;
  let dbStatus = 'not_configured';

  if (hasDb()) {
    try {
      const dbStart = Date.now();
      const database = getDb();
      await database.execute(sql`SELECT 1`);
      dbLatencyMs = Date.now() - dbStart;
      dbOk = true;
      dbStatus = 'connected';
    } catch (err) {
      dbStatus = `error: ${err instanceof Error ? err.message : 'unknown'}`;
      console.error('[health] DB check failed:', err);
    }
  } else {
    dbStatus = 'in_memory_mode';
    dbOk = true; // InMemory mode is healthy
  }

  // ── Memory usage ───────────────────────────────────────────────
  const memUsage = process.memoryUsage();
  const memory = {
    rss_mb: Math.round(memUsage.rss / 1024 / 1024),
    heap_used_mb: Math.round(memUsage.heapUsed / 1024 / 1024),
    heap_total_mb: Math.round(memUsage.heapTotal / 1024 / 1024),
    external_mb: Math.round(memUsage.external / 1024 / 1024),
  };

  // ── Uptime ─────────────────────────────────────────────────────
  const uptimeMs = Date.now() - (globalForHealth.__projectos_startedAt ?? Date.now());
  const uptimeSeconds = Math.floor(uptimeMs / 1000);

  // ── Base payload ───────────────────────────────────────────────
  const isHealthy = dbOk;

  const payload: Record<string, unknown> = {
    status: isHealthy ? 'healthy' : 'degraded',
    version: process.env.npm_package_version ?? 'dev',
    timestamp: new Date().toISOString(),
    uptime_seconds: uptimeSeconds,
    checks: {
      api: { ok: true, latency_ms: Date.now() - startedAt },
      database: { ok: dbOk, status: dbStatus, latency_ms: dbLatencyMs },
    },
    memory,
  };

  // ── Verbose diagnostics ────────────────────────────────────────
  if (verbose) {
    payload.perf = {
      caches: getAllCacheStats(),
      request_stats: getRequestStats(),
      rate_limiters: {
        api: { tracked_identities: getRateLimiter('api').size },
        webhook: { tracked_identities: getRateLimiter('webhook').size },
        default: { tracked_identities: getRateLimiter('default').size },
      },
    };

    payload.runtime = {
      node_version: process.version,
      platform: process.platform,
      arch: process.arch,
      pid: process.pid,
    };
  }

  return NextResponse.json(payload, { status: isHealthy ? 200 : 503 });
}
