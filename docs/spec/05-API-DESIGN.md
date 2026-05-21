# 05 — API Design (tRPC + SSE)

## API Conventions

- **All mutations require authentication** (via session)
- **All queries scoped to workspace** (RLS-enforced)
- **Errors use tRPC's `TRPCError`** with standard codes
- **Pagination: cursor-based** for messages, offset for lists
- **Real-time: SSE** for low-frequency, **Redis Pub/Sub** as backplane

---

## tRPC Router Structure

```
src/server/api/
├── trpc.ts                    ← procedure builders, middleware
├── root.ts                    ← root router composition
└── routers/
    ├── workspaces.ts
    ├── projects.ts
    ├── channels.ts
    ├── messages.ts
    ├── documents.ts
    ├── decisions.ts
    ├── sprints.ts
    ├── stories.ts
    ├── risks.ts
    ├── metrics.ts
    ├── agents.ts
    ├── council.ts
    ├── reports.ts
    ├── search.ts
    └── templates.ts
```

---

## Example Router: messagesRouter

```typescript
// src/server/api/routers/messages.ts
import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { messages, channels } from '@/lib/db/schema';
import { eq, desc, lt, and, isNull } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import { publishToChannel } from '@/lib/realtime/redis';

export const messagesRouter = router({
  // List messages in a channel (paginated)
  list: protectedProcedure
    .input(z.object({
      channelId: z.string().uuid(),
      cursor: z.string().datetime().optional(),  // for pagination
      limit: z.number().min(1).max(100).default(50),
    }))
    .query(async ({ ctx, input }) => {
      // Verify access (handled by RLS in production)
      const channel = await ctx.db.query.channels.findFirst({
        where: eq(channels.id, input.channelId),
      });
      if (!channel) throw new TRPCError({ code: 'NOT_FOUND' });

      const items = await ctx.db.query.messages.findMany({
        where: and(
          eq(messages.channelId, input.channelId),
          isNull(messages.parentId),  // top-level only
          isNull(messages.deletedAt),
          input.cursor ? lt(messages.createdAt, new Date(input.cursor)) : undefined,
        ),
        orderBy: [desc(messages.createdAt)],
        limit: input.limit + 1,
        with: {
          reactions: true,
        },
      });

      const hasMore = items.length > input.limit;
      const nextCursor = hasMore ? items[input.limit - 1].createdAt.toISOString() : undefined;

      return {
        items: items.slice(0, input.limit),
        nextCursor,
      };
    }),

  // Create a new message
  create: protectedProcedure
    .input(z.object({
      channelId: z.string().uuid(),
      parentId: z.string().uuid().optional(),
      content: z.string().min(1).max(50000),
      references: z.object({
        adrIds: z.array(z.string().uuid()).optional(),
        storyIds: z.array(z.string().uuid()).optional(),
      }).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const [message] = await ctx.db.insert(messages).values({
        channelId: input.channelId,
        parentId: input.parentId,
        authorType: 'user',
        authorId: ctx.session.user.id,
        content: input.content,
        references: input.references ?? {},
      }).returning();

      // Detect @agent mentions
      const agentMentions = extractAgentMentions(input.content);
      // e.g., "@cto please review" → ['cto-agent']

      if (agentMentions.length > 0) {
        await Promise.all(agentMentions.map(agentId =>
          enqueueAgentResponse({
            messageId: message.id,
            channelId: input.channelId,
            agentId,
          })
        ));
      }

      // Publish to SSE backplane
      await publishToChannel(input.channelId, {
        type: 'message.created',
        message,
      });

      return message;
    }),

  // Update message (edit)
  update: protectedProcedure
    .input(z.object({
      id: z.string().uuid(),
      content: z.string().min(1).max(50000),
    }))
    .mutation(async ({ ctx, input }) => {
      // Only author can edit
      const existing = await ctx.db.query.messages.findFirst({
        where: eq(messages.id, input.id),
      });
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND' });
      if (existing.authorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }

      const [updated] = await ctx.db.update(messages)
        .set({ content: input.content, editedAt: new Date() })
        .where(eq(messages.id, input.id))
        .returning();

      await publishToChannel(existing.channelId, {
        type: 'message.updated',
        message: updated,
      });

      return updated;
    }),

  // Delete message (soft)
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // ... similar pattern
    }),

  // List thread replies
  thread: protectedProcedure
    .input(z.object({
      parentId: z.string().uuid(),
    }))
    .query(async ({ ctx, input }) => {
      return await ctx.db.query.messages.findMany({
        where: and(
          eq(messages.parentId, input.parentId),
          isNull(messages.deletedAt),
        ),
        orderBy: [desc(messages.createdAt)],
      });
    }),

  // React to message
  react: protectedProcedure
    .input(z.object({
      messageId: z.string().uuid(),
      emoji: z.string().max(10),
    }))
    .mutation(async ({ ctx, input }) => {
      // ... toggle reaction
    }),
});
```

---

## Full Router Inventory

### workspacesRouter
```typescript
list()                          // user's workspaces
create({name, slug})            // new workspace
update({id, name})
delete({id})                    // soft delete
addMember({workspaceId, email, role})
removeMember({workspaceId, userId})
```

### projectsRouter
```typescript
list({workspaceId})
get({id})
create({workspaceId, name, slug, folderPath, templateId})
update({id, ...fields})
archive({id})
fromTemplate({workspaceId, templateId, name, folderPath})  // bootstrap from template
```

### channelsRouter
```typescript
list({projectId})
get({id})
create({projectId, name, type, description})
update({id, ...fields})
archive({id})
pin({channelId, messageId})
unpin({channelId, messageId})
```

### messagesRouter (full above)

### documentsRouter
```typescript
list({projectId, path?})         // browse directory
get({id})                        // full content
search({projectId, query})       // FTS search
pin({id})                        // mark pinned
references({id})                 // get cross-references
history({id})                    // git history of file
```

### decisionsRouter
```typescript
list({projectId, status?})
get({id})
create({projectId, title, decision, context, ...})
update({id, ...fields})
propose({id})                    // status proposed
approve({id, approverId, comment})
reject({id, approverId, reason})
supersede({id, supersededBy})
validate({id, status: 'passed'|'failed', notes})
```

### sprintsRouter
```typescript
list({projectId})
get({id})
create({projectId, goal, startDate, endDate, committedSp})
start({id})                      // status: planned → active
complete({id, reviewNotes, retroNotes})
addStory({sprintId, storyId})
removeStory({sprintId, storyId})
burndown({id})                   // returns time series for chart
```

### storiesRouter
```typescript
list({projectId, sprintId?, status?})
get({id})
create({projectId, title, description, acceptanceCriteria, effortSp})
update({id, ...fields})
calculateRice({reach, impact, confidence, effort})  // utility
moveToSprint({storyId, sprintId})
block({storyId, blockedBy})      // declare dependency
```

### risksRouter
```typescript
list({projectId, status?})
get({id})
create({projectId, description, category, probability, impact, mitigation})
update({id, ...fields})
trigger({id, notes})             // risk activates
mitigate({id, notes})            // change status
close({id, resolution})
heatmap({projectId})             // returns 5x5 grid data
```

### metricsRouter
```typescript
list({projectId, metricName, from?, to?, aggregation?: 'hour'|'day'|'week'})
record({projectId, metricName, value, metadata})
latest({projectId, metricName})  // most recent value
dashboard({projectId})           // all key KPIs in one call
evm({projectId, sprintId?})      // calculated EVM metrics
```

### agentsRouter
```typescript
list()                           // available agents
get({id})                        // agent config + recent activity
chat({agentId, channelId?, message, contextRefs?})
                                 // streaming response via tRPC subscription
invocations({projectId, agentId?, limit?})  // audit log
```

### councilRouter
```typescript
sessions.list({projectId})
sessions.get({id})
sessions.create({projectId, sessionType, topic, participantAgents})
sessions.transcript({id})        // get full transcript
templates.sprintPlanning({sprintId})  // pre-configured session
templates.sprintReview({sprintId})
templates.riskReview({projectId})
templates.adrReview({decisionId})
```

### reportsRouter
```typescript
generate({projectId, type: 'standup'|'sprint-review'|'investor-update'|'weekly-kpi'})
list({projectId})                // saved reports
get({id})
export({id, format: 'pdf'|'markdown'|'html'})
```

### searchRouter
```typescript
global({workspaceId, query, types?: ['messages','documents','decisions']})
                                 // semantic + FTS combined
suggestions({workspaceId, prefix})  // for ⌘K command palette
```

### templatesRouter
```typescript
list({workspaceId?})             // includes builtin + custom
get({id})
create({name, slug, config})
createFromProject({projectId, name})  // snapshot current project
delete({id})
```

---

## SSE Endpoints (Real-time)

File: `src/app/api/sse/[...path]/route.ts`

```typescript
// /api/sse/channel/[channelId]
// Subscribes to: channel:{id}:message events from Redis

import { NextRequest } from 'next/server';
import { subscribeToChannel } from '@/lib/realtime/redis';

export async function GET(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const [resource, id] = params.path;  // ['channel', 'uuid']

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      // Send initial heartbeat
      send({ type: 'connected', timestamp: Date.now() });

      // Subscribe to Redis channel
      const unsubscribe = await subscribeToChannel(`${resource}:${id}`, send);

      // Heartbeat every 30s to keep connection alive
      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(': heartbeat\n\n'));
      }, 30000);

      req.signal.addEventListener('abort', () => {
        unsubscribe();
        clearInterval(heartbeat);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',  // disable proxy buffering
    },
  });
}
```

### SSE Channel List

| Channel | Subscribed events | Trigger |
|---------|------------------|---------|
| `channel:{id}` | message.created, message.updated, message.deleted, message.reacted | tRPC mutations |
| `project:{id}:activity` | document.changed, decision.proposed, risk.triggered, sprint.started | Various |
| `project:{id}:metrics` | metric.recorded | metricsRouter.record |
| `council:{id}` | agent.responding, agent.responded, session.completed | Agent runner |
| `user:{id}:notifications` | mention, dm | mentions/DMs |

---

## Client Usage Example

```typescript
// src/components/ChannelView.tsx
'use client';

import { trpc } from '@/lib/trpc/client';
import { useEffect } from 'react';

export function ChannelView({ channelId }: { channelId: string }) {
  const utils = trpc.useUtils();

  // Initial fetch + paginated
  const { data, fetchNextPage } = trpc.messages.list.useInfiniteQuery(
    { channelId, limit: 50 },
    { getNextPageParam: (lastPage) => lastPage.nextCursor }
  );

  // SSE subscription
  useEffect(() => {
    const eventSource = new EventSource(`/api/sse/channel/${channelId}`);

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'message.created') {
        // Invalidate query → TanStack refetches automatically
        utils.messages.list.invalidate({ channelId });
      }
    };

    return () => eventSource.close();
  }, [channelId, utils]);

  // Mutation with optimistic update
  const sendMessage = trpc.messages.create.useMutation({
    onMutate: async ({ content }) => {
      await utils.messages.list.cancel({ channelId });
      const prev = utils.messages.list.getInfiniteData({ channelId });

      utils.messages.list.setInfiniteData({ channelId }, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: [
            {
              items: [{
                id: 'temp-' + Date.now(),
                content,
                authorType: 'user',
                createdAt: new Date(),
                _optimistic: true,
              }, ...old.pages[0].items],
              nextCursor: old.pages[0].nextCursor,
            },
            ...old.pages.slice(1),
          ],
        };
      });

      return { prev };
    },
    onError: (_, __, context) => {
      if (context?.prev) {
        utils.messages.list.setInfiniteData({ channelId }, context.prev);
      }
    },
  });

  // ... render
}
```

---

## Error Handling Conventions

```typescript
// Standard error codes
throw new TRPCError({
  code: 'UNAUTHORIZED',    // 401
  code: 'FORBIDDEN',       // 403
  code: 'NOT_FOUND',       // 404
  code: 'BAD_REQUEST',     // 400
  code: 'CONFLICT',        // 409 (e.g., duplicate slug)
  code: 'TOO_MANY_REQUESTS',  // 429 (rate limit)
  code: 'INTERNAL_SERVER_ERROR',  // 500
  message: 'Human-readable error',
  cause: originalError,
});
```

## Rate Limiting

```typescript
// src/server/api/trpc.ts
import { Ratelimit } from '@upstash/ratelimit';

const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, '10 s'),
});

export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.session?.user) throw new TRPCError({ code: 'UNAUTHORIZED' });

  const { success } = await ratelimit.limit(ctx.session.user.id);
  if (!success) throw new TRPCError({ code: 'TOO_MANY_REQUESTS' });

  return next({ ctx });
});

// Tighter limit for expensive operations
export const agentProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  const agentRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, '60 s'),  // 20 agent calls/min
  });
  const { success } = await agentRatelimit.limit(`agent:${ctx.session.user.id}`);
  if (!success) throw new TRPCError({ code: 'TOO_MANY_REQUESTS' });
  return next({ ctx });
});
```

---

## API Versioning Strategy

- **No URL versioning** (don't do `/api/v1/...`)
- **Use Zod schema evolution** — add optional fields, never remove
- **Breaking changes:** new router (`messagesV2Router`), parallel run, migrate clients
- **Document deprecations** in CHANGELOG.md, give 6 months notice
