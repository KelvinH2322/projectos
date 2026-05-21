/**
 * tRPC client — for Client Components
 *
 * Usage:
 *   'use client';
 *   import { trpc } from '@/lib/trpc/client';
 *   const { data } = trpc.health.status.useQuery();
 */

import { createTRPCReact } from '@trpc/react-query';
import type { AppRouter } from '@/server/api/root';

export const trpc = createTRPCReact<AppRouter>();
