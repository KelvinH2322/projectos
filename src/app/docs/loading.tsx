import { Skeleton, SkeletonCard } from '@/components/ui/skeleton-card';

export default function DocsLoading() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-3 h-4 w-80" />

      {/* Doc cards */}
      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>

      {/* Quick reference */}
      <Skeleton className="mt-12 h-6 w-40" />
      <div className="mt-4 space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </main>
  );
}
