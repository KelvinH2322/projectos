import Link from 'next/link';
import { getProjectStore } from '@/lib/project/demo-seed';
import { AppHeader } from '@/components/AppHeader';
import { cn } from '@/lib/utils';
import type { ProjectSummary } from '@/lib/project/types';

export default async function PortfolioPage() {
  const store = getProjectStore();
  const allProjects = await store.listProjects();
  const active = allProjects.filter((p) => p.status === 'active');
  const paused = allProjects.filter((p) => p.status === 'paused');
  const archived = allProjects.filter((p) => p.status === 'archived');

  // Aggregate stats
  let totalCriticalViolations = 0;
  let totalActiveTasks = 0;
  for (const p of active) {
    const violations = await store.listActiveViolations(p.id);
    totalCriticalViolations += violations.filter((v) => v.severity === 'critical').length;
    const tasks = await store.listTasks(p.id);
    totalActiveTasks += tasks.filter((t) => t.status === 'in_progress').length;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <header className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-semibold">Portfolio</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {allProjects.length} project{allProjects.length === 1 ? '' : 's'} across your workspace
              </p>
            </div>
            <Link
              href="/portfolio/resources"
              className="rounded-md border bg-card px-3 py-1.5 text-sm hover:bg-muted"
            >
              📊 Resource utilization
            </Link>
          </header>

          {/* Aggregate stats */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Active" value={active.length.toString()} sub="projects" />
            <StatCard label="Paused" value={paused.length.toString()} sub="projects" />
            <StatCard label="Archived" value={archived.length.toString()} sub="projects" />
            <StatCard
              label="Critical violations"
              value={totalCriticalViolations.toString()}
              sub="across active"
              tone={totalCriticalViolations > 0 ? 'warn' : 'ok'}
            />
          </section>

          {/* Active projects */}
          {active.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
                Active
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {active.map((p) => (
                  <ProjectCardAsync key={p.id} project={p} store={store} />
                ))}
              </div>
            </section>
          )}

          {/* Archived */}
          {archived.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
                Archived
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {archived.map((p) => (
                  <ArchivedCard key={p.id} project={p} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  tone = 'ok',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'ok' | 'warn';
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-1 text-3xl font-semibold',
          tone === 'warn' && 'text-amber-600 dark:text-amber-400'
        )}
      >
        {value}
      </p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

async function ProjectCardAsync({
  project,
  store,
}: {
  project: ProjectSummary;
  store: ReturnType<typeof getProjectStore>;
}) {
  const phases = await store.listPhases(project.id);
  const currentPhase = phases.find((p) => p.id === project.currentPhaseId);
  const violations = await store.listActiveViolations(project.id);
  const tasks = await store.listTasks(project.id);
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length;

  const kpiDefs = await store.listKpiDefs(project.id);
  const headlineKpi = kpiDefs[0];
  let headlineValue: number | null = null;
  if (headlineKpi) {
    const series = await store.getKpiSeries(project.id, headlineKpi.name, 30);
    headlineValue = series[series.length - 1]?.value ?? null;
  }

  return (
    <Link
      href={`/p/${project.slug}/dashboard`}
      className="block rounded-lg border bg-card p-5 transition-shadow hover:shadow-md"
    >
      <header className="flex items-start gap-3">
        <span className="text-3xl">{project.iconEmoji}</span>
        <div className="flex-1">
          <h3 className="font-semibold">{project.name}</h3>
          {project.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
              {project.description}
            </p>
          )}
        </div>
      </header>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded bg-muted/30 p-2">
          <dt className="text-muted-foreground">Phase</dt>
          <dd className="font-medium">{currentPhase?.name ?? '—'}</dd>
        </div>
        <div className="rounded bg-muted/30 p-2">
          <dt className="text-muted-foreground">In progress</dt>
          <dd className="font-medium">{inProgress} tasks</dd>
        </div>
        {headlineKpi && (
          <div className="rounded bg-muted/30 p-2">
            <dt className="text-muted-foreground">{headlineKpi.label}</dt>
            <dd className="font-medium">
              {headlineValue !== null ? formatKpi(headlineValue, headlineKpi.unit) : '—'}
            </dd>
          </div>
        )}
        <div
          className={cn(
            'rounded p-2',
            violations.length === 0
              ? 'bg-green-500/10 text-green-700 dark:text-green-300'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
          )}
        >
          <dt className="opacity-70">Violations</dt>
          <dd className="font-medium">
            {violations.length === 0 ? '✓ none' : `⚠️ ${violations.length}`}
          </dd>
        </div>
      </dl>
    </Link>
  );
}

function ArchivedCard({ project }: { project: ProjectSummary }) {
  return (
    <Link
      href={`/p/${project.slug}/dashboard`}
      className="block rounded-lg border bg-card/50 p-4 opacity-70 hover:opacity-100"
    >
      <header className="flex items-center gap-3">
        <span className="text-2xl grayscale">{project.iconEmoji}</span>
        <div className="flex-1">
          <h3 className="text-sm font-medium">{project.name}</h3>
          <p className="text-xs text-muted-foreground">
            Archived {project.endDate?.toLocaleDateString() ?? ''}
          </p>
        </div>
      </header>
    </Link>
  );
}

function formatKpi(v: number, unit?: string): string {
  const n = Number.isInteger(v) ? v.toString() : v.toFixed(2);
  if (unit === 'percent') return `${n}%`;
  if (unit === 'µs') return `${n}µs`;
  if (unit === 'months') return `${n}mo`;
  return n;
}
