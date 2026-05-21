/**
 * Health check endpoint
 * Replaces former tRPC health.status — simpler plain REST.
 *
 * GET /api/health → { status, version, checks }
 */

import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  let dbOk = false;
  let dbLatencyMs: number | null = null;

  try {
    const dbStart = Date.now();
    await db.execute(sql`SELECT 1`);
    dbLatencyMs = Date.now() - dbStart;
    dbOk = true;
  } catch (err) {
    console.error('Health DB error:', err);
  }

  const payload = {
    status: dbOk ? ('healthy' as const) : ('degraded' as const),
    version: process.env.npm_package_version ?? 'dev',
    timestamp: new Date().toISOString(),
    checks: {
      api: { ok: true, latencyMs: Date.now() - startedAt },
      database: { ok: dbOk, latencyMs: dbLatencyMs },
    },
  };

  return NextResponse.json(payload, { status: dbOk ? 200 : 503 });
}
