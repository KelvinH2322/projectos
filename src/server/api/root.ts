/**
 * Root tRPC router
 *
 * Compose all routers here. Add new routers as project grows.
 */

import { createTRPCRouter, createCallerFactory } from './trpc';
import { healthRouter } from './routers/health';

export const appRouter = createTRPCRouter({
  health: healthRouter,
  // Future routers (Phase 1+):
  // workspaces: workspacesRouter,
  // projects: projectsRouter,
  // channels: channelsRouter,
  // messages: messagesRouter,
  // documents: documentsRouter,
  // decisions: decisionsRouter,
  // sprints: sprintsRouter,
  // stories: storiesRouter,
  // risks: risksRouter,
  // metrics: metricsRouter,
  // agents: agentsRouter,
  // council: councilRouter,
});

export type AppRouter = typeof appRouter;
export const createCaller = createCallerFactory(appRouter);
