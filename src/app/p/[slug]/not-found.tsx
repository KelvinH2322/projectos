import Link from 'next/link';

export default function ProjectNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="mx-auto max-w-md text-center">
        <span className="text-5xl">📁</span>
        <h1 className="mt-4 text-2xl font-bold">Project not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This project does not exist, has been archived, or you do not have access.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/portfolio"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Browse projects
          </Link>
          <Link
            href="/"
            className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
