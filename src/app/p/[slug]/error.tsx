'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function ProjectError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[ProjectOS] Project page error:', error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6">
      <div className="mx-auto max-w-md text-center">
        <span className="text-5xl">⚠️</span>
        <h2 className="mt-4 text-xl font-bold">Failed to load project</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong while loading this project view. Try again or go back to the portfolio.
        </p>
        {error.digest && (
          <p className="mt-1 text-xs text-muted-foreground">
            Error ID: <code className="rounded bg-muted px-1.5 py-0.5">{error.digest}</code>
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Try again
          </button>
          <Link
            href="/portfolio"
            className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Back to Portfolio
          </Link>
        </div>
      </div>
    </div>
  );
}
