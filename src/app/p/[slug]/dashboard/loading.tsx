import { Skeleton, SkeletonCard, SkeletonStat } from '@/components/ui/skeleton-card';

export default function DashboardLoading() {
  return (
    <main className="flex-1 bg-muted/10 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* KPI summary row */}
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-lg border bg-card p-4">
              <Skeleton className="mb-2 h-4 w-20" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>

        {/* Active violations + recent activity */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>

        {/* Phase progress */}
        <SkeletonCard lines={2} />
      </div>
    </main>
  );
}
