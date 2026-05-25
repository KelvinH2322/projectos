import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/skeleton-card';

export default function WorkspaceSettingsLoading() {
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
        <div className="mx-auto max-w-4xl space-y-8">
          {/* Title */}
          <div>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="mt-2 h-4 w-72" />
          </div>

          {/* General section */}
          <SkeletonCard lines={3} />

          {/* Projects section */}
          <div className="rounded-lg border bg-card">
            <div className="border-b px-6 py-4">
              <Skeleton className="h-6 w-32" />
            </div>
            <div className="divide-y">
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </div>
          </div>

          {/* Members section */}
          <div className="rounded-lg border bg-card">
            <div className="border-b px-6 py-4">
              <Skeleton className="h-6 w-28" />
            </div>
            <div className="divide-y">
              <SkeletonRow />
              <SkeletonRow />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
