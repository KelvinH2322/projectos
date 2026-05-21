/**
 * tRPC HTTP handler (Next.js App Router)
 *
 * All tRPC calls go through this endpoint:
 * /api/trpc/<router>.<procedure>
 */

import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { type NextRequest } from 'next/server';
import { appRouter } from '@/server/api/root';
import { createTRPCContext } from '@/server/api/trpc';
// import { auth } from '@/lib/auth/config'; // enable after NextAuth setup

const handler = async (req: NextRequest) => {
  return fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: async () => {
      // TODO: get session from NextAuth
      // const session = await auth();
      return createTRPCContext({ session: null, headers: req.headers });
    },
    onError:
      process.env.NODE_ENV === 'development'
        ? ({ path, error }) => {
            console.error(`tRPC failed on ${path}:`, error);
          }
        : undefined,
  });
};

export { handler as GET, handler as POST };
