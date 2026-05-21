/**
 * tRPC server-side caller — for Server Components
 *
 * Usage:
 *   import { api } from '@/lib/trpc/server';
 *   const data = await api.health.status();
 */

import { headers } from 'next/headers';
import { createCaller } from '@/server/api/root';
import { createTRPCContext } from '@/server/api/trpc';

export const api = async () => {
  const heads = new Headers(await headers());
  heads.set('x-trpc-source', 'rsc');

  return createCaller(
    await createTRPCContext({
      session: null, // TODO: auth()
      headers: heads,
    })
  );
};
