import { Skeleton, SkeletonRow } from '@/components/ui/skeleton-card';

export default function TasksLoading() {
  return (
    <main className="flex-1 bg-muted/10 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Filter bar */}
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="ml-auto h-9 w-48" />
        </div>

        {/* Kanban columns */}
        <div className="grid gap-4 md:grid-cols-3">
          {['To Do', 'In Progress', 'Done'].map((col) => (
            <div key={col} className="rounded-lg border bg-card">
              <div className="border-b px-4 py-3">
                <Skeleton className="h-5 w-24" />
              </div>
              <div className="divide-y">
                <SkeletonRow />
                <SkeletonRow />
                {col === 'In Progress' && <SkeletonRow />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
