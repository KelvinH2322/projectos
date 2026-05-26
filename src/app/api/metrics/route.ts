/**
 * Prometheus metrics endpoint.
 *
 * GET /api/metrics → text/plain (Prometheus exposition format)
 *
 * Protected: requires METRICS_SECRET env var as Bearer token.
 * In dev mode, accessible without auth for convenience.
 */

import { NextResponse } from 'next/server';
import { getMetrics } from '@/lib/monitoring/metrics';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  // Auth check: require METRICS_SECRET in production
  const metricsSecret = process.env.METRICS_SECRET;
  if (metricsSecret) {
    const auth = request.headers.get('authorization');
    if (auth !== `Bearer ${metricsSecret}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
  }

  const metrics = getMetrics();
  const body = metrics.toPrometheus();

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
