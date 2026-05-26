/**
 * Public Demo — /demo
 *
 * Read-only view of the ViPLC demo project.
 * No authentication required. Shows dashboard, tasks, decisions, KPIs.
 */

import Link from 'next/link';
import { getProjectStore } from '@/lib/project/demo-seed';

export const metadata = {
  title: 'Live Demo',
  description: 'Explore a read-only demo project with dashboard, tasks, decisions, and KPIs.',
};

export default async function DemoPage() {
  const store = getProjectStore();
  const projects = await store.listProjects();
  const demo = projects[0]; // ViPLC is always the first demo project

  if (!demo) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">Demo data not available.</p>
      </main>
    );
  }

  const tasks = await store.listTasks(demo.id);
  const decisions = await store.listDecisions(demo.id);
  const kpiDefs = await store.listKpiDefs(demo.id);

  const openTasks = tasks.filter((t) => t.status !== 'done');
  const doneTasks = tasks.filter((t) => t.status === 'done');
  const pendingDecisions = decisions.filter((d) => d.status === 'proposed');

  return (
    <main id="main-content" className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b" aria-label="Demo navigation">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-xl font-bold tracking-tight">ProjectOS</Link>
          <div className="flex items-center gap-4 text-sm">
            <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
              Read-only demo
            </span>
            <Link href="/register" className="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90">
              Sign up free
            </Link>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-6 py-8">
        {/* Project header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold">{demo.name}</h1>
          <p className="mt-1 text-muted-foreground">{demo.description}</p>
          <div className="mt-3 flex gap-2">
            <Badge>Active</Badge>
            <Badge>{tasks.length} tasks</Badge>
            <Badge>{decisions.length} decisions</Badge>
            <Badge>{kpiDefs.length} KPIs</Badge>
          </div>
        </div>

        {/* Dashboard grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Open Tasks" value={openTasks.length} total={tasks.length} color="blue" />
          <StatCard label="Completed" value={doneTasks.length} total={tasks.length} color="green" />
          <StatCard label="Pending Decisions" value={pendingDecisions.length} total={decisions.length} color="yellow" />
          <StatCard label="KPI Definitions" value={kpiDefs.length} total={kpiDefs.length} suffix="tracked" color="purple" />
        </div>

        {/* Tabs */}
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          {/* Tasks */}
          <section>
            <h2 className="text-xl font-bold mb-4">Tasks</h2>
            <div className="space-y-2">
              {tasks.slice(0, 8).map((task) => (
                <div key={task.id} className="flex items-center gap-3 rounded-lg border p-3">
                  <StatusDot status={task.status} />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{task.title}</div>
                    {task.assigneeName && (
                      <div className="text-xs text-muted-foreground">@{task.assigneeName}</div>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">{task.taskKey}</span>
                </div>
              ))}
              {tasks.length > 8 && (
                <p className="text-sm text-muted-foreground text-center py-2">
                  +{tasks.length - 8} more tasks
                </p>
              )}
            </div>
          </section>

          {/* Decisions */}
          <section>
            <h2 className="text-xl font-bold mb-4">Decisions (ADRs)</h2>
            <div className="space-y-2">
              {decisions.slice(0, 8).map((dec) => (
                <div key={dec.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{dec.title}</span>
                    <DecisionBadge status={dec.status} />
                  </div>
                  {dec.proposedBy && (
                    <div className="text-xs text-muted-foreground mt-1">by @{dec.proposedBy}</div>
                  )}
                </div>
              ))}
              {decisions.length > 8 && (
                <p className="text-sm text-muted-foreground text-center py-2">
                  +{decisions.length - 8} more decisions
                </p>
              )}
            </div>
          </section>
        </div>

        {/* KPIs */}
        <section className="mt-10">
          <h2 className="text-xl font-bold mb-4">KPIs</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {kpiDefs.map((kpi) => (
              <div key={kpi.name} className="rounded-lg border p-4">
                <div className="text-sm font-medium">{kpi.label}</div>
                <div className="mt-2 flex items-baseline gap-2">
                  {kpi.unit && <span className="text-sm text-muted-foreground">{kpi.unit}</span>}
                </div>
                {kpi.target != null && (
                  <div className="mt-1 text-xs text-muted-foreground">
                    Target: {kpi.target} {kpi.unit ?? ''}
                  </div>
                )}
                <div className="mt-1 flex items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{kpi.chartType}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <div className="mt-12 rounded-xl border bg-muted/30 p-8 text-center">
          <h3 className="text-xl font-bold">Like what you see?</h3>
          <p className="mt-2 text-muted-foreground">
            Create your own project with AI agents in minutes.
          </p>
          <div className="mt-4 flex items-center justify-center gap-4">
            <Link href="/register" className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Get started free
            </Link>
            <Link href="/docs" className="rounded-md border px-6 py-2.5 text-sm font-medium hover:bg-muted">
              Read the docs
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

// ── Helper components ────────────────────────────────────────────

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
      {children}
    </span>
  );
}

function StatCard({ label, value, total, suffix, color }: {
  label: string; value: number; total: number; suffix?: string; color: string;
}) {
  const colors: Record<string, string> = {
    blue: 'text-blue-600 dark:text-blue-400',
    green: 'text-green-600 dark:text-green-400',
    yellow: 'text-yellow-600 dark:text-yellow-400',
    purple: 'text-purple-600 dark:text-purple-400',
  };
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${colors[color] ?? ''}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-1">
        {suffix ? `${total} ${suffix}` : `of ${total} total`}
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: string }) {
  const colors: Record<string, string> = {
    todo: 'bg-gray-400',
    'in-progress': 'bg-blue-500',
    'in_progress': 'bg-blue-500',
    done: 'bg-green-500',
    blocked: 'bg-red-500',
  };
  return <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${colors[status] ?? 'bg-gray-400'}`} />;
}

function DecisionBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    proposed: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    approved: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    rejected: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  };
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${styles[status] ?? 'bg-muted'}`}>
      {status}
    </span>
  );
}
