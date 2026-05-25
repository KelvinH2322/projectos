import { Skeleton, SkeletonCard, SkeletonStat } from '@/components/ui/skeleton-card';

export default function PortfolioLoading() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Header skeleton */}
      <header className="border-b bg-background">
        <div className="flex items-center gap-4 px-4 py-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="ml-auto h-8 w-8 rounded-full" />
        </div>
      </header>

      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-6xl space-y-8">
          {/* Title */}
          <div>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="mt-2 h-4 w-64" />
          </div>

          {/* Stats row */}
          <div className="flex gap-6">
            <SkeletonStat />
            <SkeletonStat />
            <SkeletonStat />
            <SkeletonStat />
          </div>

          {/* Project cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
          </div>
        </div>
      </main>
    </div>
  );
}
