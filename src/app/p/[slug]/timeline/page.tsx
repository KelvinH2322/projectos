import { TabNav } from '@/components/project/TabNav';
import { getProjectStore } from '@/lib/project/demo-seed';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/utils';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function TimelinePage({ params }: PageProps) {
  const { slug } = await params;
  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) notFound();

  const phases = await store.listPhases(project.id);

  // Compute timeline bounds (use project.startDate to 6 months ahead)
  const start = project.startDate ?? phases[0]?.startedAt ?? new Date();
  const lastTarget =
    phases.reduce<Date | null>((max, p) => {
      const d = p.completedAt ?? p.targetCompletion ?? null;
      if (!max && d) return d;
      if (d && max && d > max) return d;
      return max;
    }, null) ?? new Date(start.getTime() + 180 * 86_400_000);

  const totalMs = lastTarget.getTime() - start.getTime();

  return (
    <>
      <TabNav projectSlug={slug} activeTab="timeline" />
      <main className="flex-1 overflow-x-auto bg-muted/10 p-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-1 text-lg font-medium">Phase Timeline</h2>
          <p className="mb-6 text-sm text-muted-foreground">
            {start.toLocaleDateString()} — {lastTarget.toLocaleDateString()}
          </p>

          <div className="space-y-3">
            {phases.map((phase) => {
              const phaseStart =
                phase.startedAt ??
                (phase.order === 1
                  ? start
                  : phases[phase.order - 2]?.completedAt ?? start);
              const phaseEnd =
                phase.completedAt ?? phase.targetCompletion ?? lastTarget;

              const leftPct =
                ((phaseStart.getTime() - start.getTime()) / totalMs) * 100;
              const widthPct =
                ((phaseEnd.getTime() - phaseStart.getTime()) / totalMs) * 100;

              return (
                <div key={phase.id} className="grid grid-cols-[180px_1fr] items-center gap-3">
                  <div className="text-sm">
                    <p className="font-medium">{phase.name}</p>
                    <p className="text-xs text-muted-foreground">{phase.status}</p>
                  </div>
                  <div className="relative h-8 rounded bg-muted/30">
                    <div
                      className={cn(
                        'absolute inset-y-0 rounded border',
                        phase.status === 'completed' && 'border-green-500/50 bg-green-500/20',
                        phase.status === 'active' && 'border-indigo-500/60 bg-indigo-500/25',
                        phase.status === 'transitioning' && 'border-amber-500/60 bg-amber-500/25',
                        phase.status === 'planned' && 'border-muted-foreground/30 bg-muted-foreground/10'
                      )}
                      style={{
                        left: `${Math.max(0, leftPct)}%`,
                        width: `${Math.max(2, Math.min(100, widthPct))}%`,
                      }}
                    >
                      <span className="absolute inset-0 flex items-center px-2 text-xs font-medium">
                        {phase.name}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <Legend color="bg-green-500/20 border-green-500/50" label="Completed" />
            <Legend color="bg-indigo-500/25 border-indigo-500/60" label="Active" />
            <Legend color="bg-amber-500/25 border-amber-500/60" label="Transitioning" />
            <Legend color="bg-muted-foreground/10 border-muted-foreground/30" label="Planned" />
          </div>
        </div>
      </main>
    </>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={cn('inline-block h-4 w-8 rounded border', color)} />
      <span>{label}</span>
    </div>
  );
}
