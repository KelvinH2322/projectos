# 10 — Multi-Project Model

## Hierarchy

```
User
 └── Workspaces (can belong to many)
       └── Projects (1-many per workspace)
             ├── Channels
             ├── Documents (synced from folder)
             ├── Decisions
             ├── Sprints
             ├── Stories
             ├── Risks
             ├── KPI Metrics
             ├── Agents (instances)
             └── Council Sessions
```

### Real-world example

```
Founder "Khoa"
 ├── Workspace: "Personal Ventures"
 │    ├── Project: ViPLC (industrial-hardware template)
 │    ├── Project: SmartFarm (industrial-hardware template)
 │    └── Project: EVCharger (archived)
 │
 ├── Workspace: "Side Projects"
 │    ├── Project: Blog Generator (saas-web-app template)
 │    └── Project: Open-source PLC tools (open-source template)
 │
 └── Workspace: "Acme Corp Consulting"
      ├── Project: Acme Modernization (consulting template)
      └── Project: Acme Phase 2 (consulting template)
```

---

## Why Workspaces?

Workspaces provide **isolation boundaries** for:
- **Billing** — separate Anthropic costs per workspace
- **Access control** — invite collaborators to specific workspace only
- **Branding** — different name, logo, colors
- **Templates** — workspace-specific templates
- **Reports** — aggregate metrics within workspace

A founder might have:
- "Personal" — own ventures, no collaborators
- "Acme Corp" — client work, with Acme team
- "Open Source" — community projects, public templates

---

## Project Isolation

Each project is **fully isolated**:
- Separate folder (`~/viplc/`, `~/smartfarm/`)
- Separate channels, documents, decisions
- Separate AI agent instances (each can have different model/config)
- Separate KPI tracking

**Shared across projects (within workspace):**
- User identity & session
- Templates
- Notification preferences
- Visual theme

**Shared globally:**
- Skill packages (ECC installed once, used by all projects)

---

## Switching Projects

UI: top-bar dropdown shows current project, click to switch.

```
┌──────────────────────────────────────────────────────┐
│  ProjectOS    ⭐ ViPLC ▼   ...                       │
└──────────────────────────────────────────────────────┘
                  ↓ click
┌──────────────────────────────────────────────────────┐
│  Recent projects:                                    │
│  ⭐ ViPLC                          Industrial PLC    │
│  📱 SmartFarm                      IoT (At Risk)    │
│  ─────────────────────────────────                  │
│  Workspaces:                                         │
│  ▼ Personal Ventures (3 projects)                   │
│    ⭐ ViPLC                                          │
│    📱 SmartFarm                                      │
│    🚗 EVCharger (archived)                          │
│  ▼ Side Projects                                    │
│  ▼ Acme Consulting                                  │
│  ─────────────────────────────────                  │
│  + New project                                       │
│  + New workspace                                     │
│  ⚙️ Manage workspaces                                │
└──────────────────────────────────────────────────────┘
```

Keyboard shortcut: `⌘P` to open project switcher.

---

## URL Structure

```
/                                  → Portfolio dashboard
/w/{workspace-slug}                → Workspace dashboard
/w/{ws}/p/{project-slug}           → Project hub
/w/{ws}/p/{slug}/c/{channel}      → Channel view
/w/{ws}/p/{slug}/docs/{path}      → Document viewer
/w/{ws}/p/{slug}/adr/{number}     → ADR detail
/w/{ws}/p/{slug}/sprint/{num}     → Sprint detail
/w/{ws}/p/{slug}/analytics        → Analytics
/w/{ws}/p/{slug}/agents/{id}      → Agent chat (DM)
/w/{ws}/p/{slug}/council/{id}     → Council session
/w/{ws}/p/{slug}/settings         → Project settings
```

---

## Portfolio Dashboard

Cross-project view aggregating from all projects in current workspace:

```typescript
// portfolioRouter.dashboard
export const dashboard = protectedProcedure.query(async ({ ctx }) => {
  const projects = await ctx.db.query.projects.findMany({
    where: and(
      eq(projects.workspaceId, ctx.workspaceId),
      eq(projects.status, 'active'),
    ),
    with: {
      currentSprint: true,
      latestKpis: true,
      criticalRisks: true,
    },
  });

  return {
    totalProjects: projects.length,
    totalBudget: sum(projects.map(p => p.budgetTotal)),
    totalSpent: sum(projects.map(p => p.budgetConsumed)),
    onTrackCount: projects.filter(p => p.spi > 0.9 && p.cpi > 0.95).length,
    atRiskCount: projects.filter(p => p.spi < 0.9 || p.cpi < 0.9).length,
    aggregateRunwayMonths: calculateAggregateRunway(projects),
    totalCriticalRisks: sum(projects.map(p => p.criticalRisks.length)),
    totalAgentCostMonthly: await calculateAgentCostThisMonth(ctx.workspaceId),
    projects,
  };
});
```

---

## Cross-Project Operations

### Search across all projects

```typescript
// searchRouter.global
export const global = protectedProcedure
  .input(z.object({
    workspaceId: z.string().uuid(),
    query: z.string(),
    types: z.array(z.enum(['messages', 'documents', 'decisions'])).optional(),
  }))
  .query(async ({ ctx, input }) => {
    const projectIds = await ctx.db.query.projects.findMany({
      where: eq(projects.workspaceId, input.workspaceId),
      columns: { id: true },
    }).then(rows => rows.map(r => r.id));

    // Search across all projects in workspace
    const results = await Promise.all([
      searchMessages(projectIds, input.query),
      searchDocuments(projectIds, input.query),
      searchDecisions(projectIds, input.query),
    ]);

    return interleaveByRelevance(results);
  });
```

### Cross-project notifications

```typescript
// Notification feed for current user across all their projects
export const notifications = protectedProcedure.query(async ({ ctx }) => {
  return await ctx.db.query.mentions.findMany({
    where: and(
      eq(mentions.mentionedId, ctx.session.user.id),
      eq(mentions.acknowledged, false),
    ),
    with: { message: { with: { channel: { with: { project: true } } } } },
    orderBy: [desc(mentions.createdAt)],
    limit: 50,
  });
});
```

### Aggregate KPI dashboard

```typescript
// Compare KPIs across projects
export const kpiComparison = protectedProcedure
  .input(z.object({
    workspaceId: z.string().uuid(),
    metricName: z.string(),  // 'spi'
    period: z.enum(['7d', '30d', '90d']),
  }))
  .query(async ({ ctx, input }) => {
    const projects = await getActiveProjects(input.workspaceId);

    const series = await Promise.all(projects.map(async (p) => ({
      projectId: p.id,
      projectName: p.name,
      data: await getKpiTimeSeries(p.id, input.metricName, input.period),
    })));

    return series;
  });
```

---

## Resource Management

### Agent Cost Aggregation

```typescript
// Total token spend across all projects
export const monthlyCostSummary = protectedProcedure
  .input(z.object({ workspaceId: z.string().uuid() }))
  .query(async ({ ctx, input }) => {
    const monthStart = startOfMonth(new Date());

    const result = await ctx.db
      .select({
        projectId: agentInvocations.projectId,
        projectName: projects.name,
        agentId: agentInvocations.agentId,
        totalCostUsd: sql`SUM(cost_usd)`,
        totalTokens: sql`SUM(tokens_input + tokens_output)`,
        invocationCount: sql`COUNT(*)`,
      })
      .from(agentInvocations)
      .innerJoin(projects, eq(projects.id, agentInvocations.projectId))
      .where(and(
        eq(projects.workspaceId, input.workspaceId),
        gte(agentInvocations.createdAt, monthStart),
      ))
      .groupBy(agentInvocations.projectId, projects.name, agentInvocations.agentId);

    return result;
  });
```

### Founder Time Allocation

Track how much time founder spends in each project (passive tracking):

```typescript
// Increment on every active session
export async function trackUserActivity(projectId: string, userId: string) {
  // Track 5-minute buckets to avoid noise
  const bucket = Math.floor(Date.now() / (5 * 60 * 1000));
  await redis.zincrby(`activity:${userId}:${bucket}`, 1, projectId);
  await redis.expire(`activity:${userId}:${bucket}`, 86400);  // 24h
}

// Weekly aggregation
export async function weeklyTimeReport(userId: string) {
  // Aggregate 5-min buckets into project hours
  // Returns: [{projectId, hoursThisWeek, percentage}]
}
```

---

## Workspace-Level Settings

```typescript
{
  "workspace": {
    "name": "Personal Ventures",
    "slug": "personal",
    "defaultModel": "claude-sonnet-4-6",
    "monthlyBudgetUsd": 200,
    "timezone": "Asia/Ho_Chi_Minh",
    "language": "vi",  // Vietnamese UI
    "theme": "dark",
    "notifications": {
      "criticalRisks": true,
      "councilCompleted": true,
      "weeklyDigest": "monday-9am",
      "channelMentions": "all"
    },
    "integrations": {
      "github": { "enabled": true, "token": "..." },
      "email": { "smtp": "..." }
    }
  }
}
```

---

## Archiving

```typescript
export const archive = protectedProcedure
  .input(z.object({ projectId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    await ctx.db.update(projects)
      .set({ status: 'archived' })
      .where(eq(projects.id, input.projectId));

    // Stop file watcher
    await stopWatcherForProject(input.projectId);

    // Stop agent runners
    await stopAgentsForProject(input.projectId);

    // Project remains read-only accessible
  });
```

Archived projects:
- Show in portfolio with greyed-out card
- Read-only views still work (docs, decisions, history)
- No new messages/sprints can be created
- File watcher stopped (lower resource use)
- Can be un-archived later

---

## Project Cloning

For "fork this project" use case:

```typescript
export const clone = protectedProcedure
  .input(z.object({
    sourceProjectId: z.string().uuid(),
    newName: z.string(),
    newFolderPath: z.string(),
    options: z.object({
      copyDocuments: z.boolean().default(true),
      copyDecisions: z.boolean().default(true),
      copyRisks: z.boolean().default(false),  // probably not relevant
      copySprints: z.boolean().default(false),
      copyChannels: z.boolean().default(true),
      copyAgents: z.boolean().default(true),
    }),
  }))
  .mutation(async ({ ctx, input }) => {
    const source = await getProject(input.sourceProjectId);

    // Create new project from same template
    const newProject = await createProjectFromTemplate({
      workspaceId: source.workspaceId,
      templateId: source.templateId,
      projectName: input.newName,
      projectSlug: slugify(input.newName),
      folderPath: input.newFolderPath,
    });

    // Copy selected data
    if (input.options.copyDocuments) {
      await copyDocuments(source.id, newProject.id, input.newFolderPath);
    }
    if (input.options.copyDecisions) {
      await copyDecisions(source.id, newProject.id);
    }
    // ... etc

    return newProject;
  });
```

---

## Limits & Scaling

### Solo founder (default tier)
- Workspaces: unlimited
- Projects per workspace: unlimited (recommend ≤ 10 active)
- Channels per project: unlimited (recommend ≤ 20)
- Total active projects (file watchers): recommend ≤ 20
- Each watcher uses ~10MB RAM

### Resource scaling

```typescript
// Auto-suspend watcher for inactive projects
export async function reconcileWatchers() {
  const activeProjects = await db.query.projects.findMany({
    where: eq(projects.status, 'active'),
  });

  for (const project of activeProjects) {
    const lastActivity = await getLastActivity(project.id);
    const daysSince = differenceInDays(new Date(), lastActivity);

    if (daysSince > 30 && hasActiveWatcher(project.id)) {
      // Suspend watcher for projects untouched for 30+ days
      await stopWatcherForProject(project.id);
      await markWatcherSuspended(project.id);
    }
  }
}

// Resume on activity
export async function resumeIfSuspended(projectId: string) {
  if (isWatcherSuspended(projectId)) {
    const project = await getProject(projectId);
    await startWatcherForProject(projectId, project.folderPath);
  }
}
```
