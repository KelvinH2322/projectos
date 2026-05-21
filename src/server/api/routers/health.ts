/**
 * Health router — smoke test endpoint
 * Verifies tRPC setup + database connectivity
 */

import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { createTRPCRouter, publicProcedure } from '../trpc';

export const healthRouter = createTRPCRouter({
  /**
   * Returns server status + version + DB ping
   */
  status: publicProcedure.query(async ({ ctx }) => {
    const startedAt = Date.now();
    let dbOk = false;
    let dbLatencyMs: number | null = null;

    try {
      const dbStart = Date.now();
      await ctx.db.execute(sql`SELECT 1 AS ok`);
      dbLatencyMs = Date.now() - dbStart;
      dbOk = true;
    } catch (err) {
      console.error('Health check DB error:', err);
    }

    return {
      status: dbOk ? ('healthy' as const) : ('degraded' as const),
      version: process.env.npm_package_version ?? 'dev',
      timestamp: new Date().toISOString(),
      checks: {
        api: { ok: true, latencyMs: Date.now() - startedAt },
        database: { ok: dbOk, latencyMs: dbLatencyMs },
      },
    };
  }),

  /**
   * Echo for testing input validation
   */
  echo: publicProcedure
    .input(z.object({ message: z.string().min(1).max(500) }))
    .query(({ input }) => ({
      echoed: input.message,
      length: input.message.length,
      receivedAt: new Date().toISOString(),
    })),
});
