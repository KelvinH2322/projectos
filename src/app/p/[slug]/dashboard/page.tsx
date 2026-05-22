import { TabNav } from '@/components/project/TabNav';
import { getProjectStore } from '@/lib/project/demo-seed';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/utils';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function DashboardPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) notFound();

  const [phases, tasks, decisions, violations, kpiDefs, activity] =
    await Promise.all([
      store.listPhases(project.id),
      store.listTasks(project.id),
      store.listDecisions(project.id),
      store.listActiveViolations(project.id),
      store.listKpiDefs(project.id),
      store.recentActivity(project.id, 8),
    ]);

  // Latest value per KPI
  const kpiLatest = await Promise.all(
    kpiDefs.map(async (def) => {
      const series = await store.getKpiSeries(project.id, def.name, 30);
      const latest = series[series.length - 1];
      return { def, latest };
    })
  );

  const activePhase = phases.find((p) => p.id === project.currentPhaseId);
  const completedPhases = phases.filter((p) => p.status === 'completed').length;
  const totalPhases = phases.length;
  const phaseProgressPct = Math.round((completedPhases / totalPhases) * 100);

  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress');
  const proposedDecisions = decisions.filter((d) => d.status === 'proposed');

  return (
    <>
      <TabNav projectSlug={slug} activeTab="dashboard" />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* KPI tiles */}
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
              KPI Snapshot
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {kpiLatest.map(({ def, latest }) => (
                <KpiTile key={def.name} def={def} latest={latest?.value} />
              ))}
            </div>
          </section>

          {/* Phase progress + Violations */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-lg border bg-card p-4">
              <h3 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
                Phase Progress
              </h3>
              <div className="mb-3 flex items-end justify-between">
                <div>
                  <p className="text-2xl font-semibold">
                    {completedPhases}
                    <span className="text-base font-normal text-muted-foreground">
                      /{totalPhases}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">phases completed</p>
                </div>
                <p className="text-sm">
                  Active: <span className="font-medium">{activePhase?.name ?? '—'}</span>
                </p>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-indigo-500 transition-all"
                  style={{ width: `${phaseProgressPct}%` }}
                />
              </div>
              <ul className="mt-4 space-y-1.5 text-sm">
                {phases.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex h-2 w-2 rounded-full',
                        p.status === 'completed' && 'bg-green-500',
                        p.status === 'active' && 'bg-indigo-500',
                        p.status === 'transitioning' && 'bg-amber-500',
                        p.status === 'planned' && 'bg-muted-foreground/30'
                      )}
                    />
                    <span
                      className={cn(
                        p.status === 'planned' && 'text-muted-foreground'
                      )}
                    >
                      {p.name}
                    </span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {p.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-lg border bg-card p-4">
              <h3 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
                Active Violations
              </h3>
              {violations.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  ✅ None — all rules pass.
                </p>
              ) : (
                <ul className="space-y-2">
                  {violations.map((v) => (
                    <li
                      key={v.id}
                      className={cn(
                        'rounded border p-2.5 text-sm',
                        v.severity === 'critical' && 'border-red-500/40 bg-red-500/5',
                        v.severity === 'warning' && 'border-amber-500/40 bg-amber-500/5',
                        v.severity === 'info' && 'border-blue-500/40 bg-blue-500/5'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">
                          {severityIcon(v.severity)} {v.ruleId}
                        </span>
                      </div>
                      <p className="mt-1">{v.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Quick stats + activity */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-lg border bg-card p-4">
              <h3 className="mb-2 text-sm font-semibold uppercase text-muted-foreground">
                In Progress
              </h3>
              <p className="text-3xl font-semibold">{inProgressTasks.length}</p>
              <p className="text-xs text-muted-foreground">tasks active</p>
            </section>
            <section className="rounded-lg border bg-card p-4">
              <h3 className="mb-2 text-sm font-semibold uppercase text-muted-foreground">
                Pending Decisions
              </h3>
              <p className="text-3xl font-semibold">{proposedDecisions.length}</p>
              <p className="text-xs text-muted-foreground">ADRs awaiting approval</p>
            </section>
            <section className="rounded-lg border bg-card p-4">
              <h3 className="mb-2 text-sm font-semibold uppercase text-muted-foreground">
                Active Phase
              </h3>
              <p className="text-lg font-semibold">{activePhase?.name ?? '—'}</p>
              <p className="text-xs text-muted-foreground">
                Order {activePhase?.order ?? '?'} of {totalPhases}
              </p>
            </section>
          </div>

          <section className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
              Recent Activity
            </h3>
            <ul className="space-y-2">
              {activity.map((a) => (
                <li key={a.id} className="flex items-start gap-3 text-sm">
                  <span>{a.actorEmoji}</span>
                  <div className="flex-1">
                    <p>
                      <span className="font-medium">{a.actorName}</span> — {a.message}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {timeAgo(a.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}

function KpiTile({
  def,
  latest,
}: {
  def: { name: string; label: string; unit?: string; target?: string };
  latest?: number;
}) {
  const value = latest !== undefined ? formatKpi(latest, def.unit) : '—';
  const meeting = latest !== undefined && def.target
    ? checkTarget(latest, def.target)
    : null;

  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{def.label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      {def.target && (
        <p className="mt-1 flex items-center gap-1 text-xs">
          <span className={meeting === false ? 'text-red-500' : 'text-green-500'}>
            {meeting === false ? '⚠️' : '🟢'}
          </span>
          <span className="text-muted-foreground">target {def.target}</span>
        </p>
      )}
    </div>
  );
}

function severityIcon(s: string): string {
  if (s === 'critical') return '🔴';
  if (s === 'warning') return '🟡';
  return '🔵';
}

function formatKpi(v: number, unit?: string): string {
  const num = Number.isInteger(v) ? v.toString() : v.toFixed(2);
  if (unit === 'percent') return `${num}%`;
  if (unit === 'µs') return `${num}µs`;
  if (unit === 'months') return `${num}mo`;
  if (unit === 'count') return num;
  return num;
}

function checkTarget(value: number, target: string): boolean {
  const m = target.trim().match(/^(>=|<=|>|<|=|==)\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return true;
  const num = Number(m[2]);
  switch (m[1]) {
    case '>=': return value >= num;
    case '<=': return value <= num;
    case '>': return value > num;
    case '<': return value < num;
    case '=':
    case '==': return value === num;
  }
  return true;
}

function timeAgo(d: Date): string {
  const ms = Date.now() - d.getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  return `${day}d ago`;
}
