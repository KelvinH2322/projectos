/**
 * tRPC server setup
 *
 * Defines: context, procedure builders, middleware
 */

import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { ZodError } from 'zod';
import type { Session } from 'next-auth';
import { db } from '@/lib/db';

// ============================================================
// CONTEXT
// ============================================================

export interface CreateContextOptions {
  session: Session | null;
  headers: Headers;
}

export async function createTRPCContext(opts: CreateContextOptions) {
  return {
    db,
    session: opts.session,
    headers: opts.headers,
  };
}

export type Context = Awaited<ReturnType<typeof createTRPCContext>>;

// ============================================================
// INITIALIZATION
// ============================================================

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

// ============================================================
// EXPORTS
// ============================================================

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;

/**
 * Public procedure: anyone can call (no auth required)
 */
export const publicProcedure = t.procedure;

/**
 * Protected procedure: requires authenticated user
 */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
  return next({
    ctx: {
      ...ctx,
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});
