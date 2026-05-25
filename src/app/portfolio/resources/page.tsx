import Link from 'next/link';
import { getProjectStore } from '@/lib/project/demo-seed';
import { AppHeader } from '@/components/AppHeader';
import { cn } from '@/lib/utils';
import type { ProjectSummary, Task } from '@/lib/project/types';

/**
 * Resource Utilization View — T7-006
 *
 * Shows founder time allocation and agent cost estimates across all active
 * projects. Data is derived from in-memory store (tasks + activity).
 *
 * This is a read-only analytics page; no mutations.
 * When Postgres is wired (Tuan 9), this will query real time-tracking data.
 */

interface ProjectResourceData {
  project: ProjectSummary;
  activeTasks: number;
  totalTasks: number;
  inProgressTasks: Task[];
  estimatedHoursPerWeek: number;
  agentActions: number;
}

export default async function ResourcesPage() {
  const store = getProjectStore();
  const allProjects = await store.listProjects();
  const activeProjects = allProjects.filter((p) => p.status === 'active');

  // Gather resource data for each active project
  const resourceData: ProjectResourceData[] = [];
  let totalHoursPerWeek = 0;
  let totalAgentActions = 0;

  for (const project of activeProjects) {
    const tasks = await store.listTasks(project.id);
    const inProgress = tasks.filter((t) => t.status === 'in_progress');
    const activity = await store.recentActivity(project.id, 100);
    const agentActions = activity.filter(
      (a) => a.actorEmoji === '🤖'
    ).length;

    // Estimate: ~4 hours/week per in-progress task (heuristic for solo founder)
    const estimatedHours = inProgress.length * 4;

    resourceData.push({
      project,
      activeTasks: inProgress.length,
      totalTasks: tasks.length,
      inProgressTasks: inProgress,
      estimatedHoursPerWeek: estimatedHours,
      agentActions,
    });

    totalHoursPerWeek += estimatedHours;
    totalAgentActions += agentActions;
  }

  const FOUNDER_CAPACITY_HOURS = 40; // 40h/week capacity
  const utilizationPercent = Math.min(
    100,
    Math.round((totalHoursPerWeek / FOUNDER_CAPACITY_HOURS) * 100)
  );
  const isOverloaded = totalHoursPerWeek > FOUNDER_CAPACITY_HOURS;

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* ── Header ───────────────────────────────── */}
          <header className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link href="/portfolio" className="hover:underline">
                  Portfolio
                </Link>
                <span>/</span>
                <span>Resources</span>
              </div>
              <h1 className="mt-1 text-3xl font-semibold">Resource Utilization</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Founder time allocation and AI agent activity across {activeProjects.length} active project{activeProjects.length !== 1 ? 's' : ''}
              </p>
            </div>
          </header>

          {/* ── Summary Cards ────────────────────────── */}
          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryCard
              label="Founder Utilization"
              value={`${utilizationPercent}%`}
              sub={`${totalHoursPerWeek}h / ${FOUNDER_CAPACITY_HOURS}h per week`}
              tone={isOverloaded ? 'critical' : utilizationPercent > 80 ? 'warn' : 'ok'}
            />
            <SummaryCard
              label="In-Progress Tasks"
              value={String(resourceData.reduce((s, r) => s + r.activeTasks, 0))}
              sub={`across ${activeProjects.length} projects`}
              tone="ok"
            />
            <SummaryCard
              label="AI Agent Actions"
              value={String(totalAgentActions)}
              sub="in recent activity"
              tone="ok"
            />
          </div>

          {/* ── Utilization Bar ──────────────────────── */}
          <section className="rounded-lg border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">Time Allocation by Project</h2>
            <div className="space-y-4">
              {resourceData.map((r) => {
                const pct =
                  totalHoursPerWeek > 0
                    ? Math.round((r.estimatedHoursPerWeek / FOUNDER_CAPACITY_HOURS) * 100)
                    : 0;
                return (
                  <div key={r.project.id}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span>{r.project.iconEmoji}</span>
                        <Link
                          href={`/p/${r.project.slug}/dashboard`}
                          className="font-medium hover:underline"
                        >
                          {r.project.name}
                        </Link>
                      </span>
                      <span className="text-muted-foreground">
                        ~{r.estimatedHoursPerWeek}h/wk ({pct}%)
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: r.project.colorHex ?? '#6366f1',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {/* Remaining capacity */}
              {!isOverloaded && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Available capacity</span>
                    <span className="text-muted-foreground">
                      ~{FOUNDER_CAPACITY_HOURS - totalHoursPerWeek}h/wk (
                      {100 - utilizationPercent}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-green-400/30"
                      style={{
                        width: `${100 - utilizationPercent}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              {isOverloaded && (
                <div className="mt-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  Overloaded by {totalHoursPerWeek - FOUNDER_CAPACITY_HOURS}h/week.
                  Consider deferring tasks or splitting work across sprints.
                </div>
              )}
            </div>
          </section>

          {/* ── Per-Project Detail ────────────────────── */}
          <section className="rounded-lg border bg-card">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold">Active Tasks Detail</h2>
            </div>
            <div className="divide-y">
              {resourceData.map((r) => (
                <ProjectDetail key={r.project.id} data={r} />
              ))}
            </div>
          </section>

          {/* ── Agent Cost Estimate ───────────────────── */}
          <section className="rounded-lg border bg-card p-6">
            <h2 className="mb-3 text-lg font-semibold">AI Agent Cost Estimate</h2>
            <p className="text-sm text-muted-foreground">
              Based on {totalAgentActions} agent actions across active projects.
              Real cost tracking will be available when Anthropic API usage is wired in Tuan 10.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <CostCard
                label="Estimated tokens/day"
                value="~50K"
                note="advice + reviews + measurements"
              />
              <CostCard
                label="Estimated cost/month"
                value="~$8"
                note="Haiku for routine, Sonnet for reviews"
              />
              <CostCard
                label="ROI factor"
                value="~20x"
                note="vs manual governance + tracking"
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────

function SummaryCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: 'ok' | 'warn' | 'critical';
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-1 text-2xl font-bold',
          tone === 'critical' && 'text-destructive',
          tone === 'warn' && 'text-amber-600 dark:text-amber-400'
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function CostCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function ProjectDetail({ data }: { data: ProjectResourceData }) {
  const { project, inProgressTasks, totalTasks, agentActions } = data;

  return (
    <div className="px-6 py-4">
      <div className="flex items-center gap-3">
        <span className="text-xl">{project.iconEmoji}</span>
        <div className="flex-1">
          <Link
            href={`/p/${project.slug}/tasks`}
            className="font-medium hover:underline"
          >
            {project.name}
          </Link>
          <p className="text-sm text-muted-foreground">
            {inProgressTasks.length} in-progress / {totalTasks} total tasks
            {agentActions > 0 && ` · ${agentActions} agent actions`}
          </p>
        </div>
      </div>
      {inProgressTasks.length > 0 && (
        <ul className="ml-9 mt-2 space-y-1">
          {inProgressTasks.map((t) => (
            <li
              key={t.id}
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              <span className="font-mono text-xs">{t.taskKey}</span>
              <span className="truncate">{t.title}</span>
              {t.assigneeName && (
                <span className="ml-auto shrink-0 text-xs">
                  → {t.assigneeName}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
