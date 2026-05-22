import { TabNav } from '@/components/project/TabNav';
import { getProjectStore } from '@/lib/project/demo-seed';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/utils';
import type { Task, TaskStatus } from '@/lib/project/types';

const COLUMNS: Array<{ status: TaskStatus; label: string; icon: string }> = [
  { status: 'todo', label: 'Todo', icon: '📋' },
  { status: 'in_progress', label: 'In Progress', icon: '🔥' },
  { status: 'blocked', label: 'Blocked', icon: '⏸️' },
  { status: 'review', label: 'Review', icon: '✋' },
  { status: 'done', label: 'Done', icon: '✓' },
];

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function TasksPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) notFound();

  const tasks = await store.listTasks(project.id);

  // Aggregate WIP per person to flag over-limit
  const wipByAssignee = new Map<string, number>();
  for (const t of tasks) {
    if (t.status === 'in_progress' && t.assigneeName) {
      wipByAssignee.set(
        t.assigneeName,
        (wipByAssignee.get(t.assigneeName) ?? 0) + 1
      );
    }
  }
  const WIP_DEFAULT = 3;

  return (
    <>
      <TabNav projectSlug={slug} activeTab="tasks" />
      <main className="flex-1 overflow-x-auto bg-muted/10 p-4">
        <div className="mb-4 flex items-center justify-between px-2">
          <h2 className="text-lg font-medium">{tasks.length} tasks</h2>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            {[...wipByAssignee.entries()].map(([name, n]) => (
              <span
                key={name}
                className={cn(
                  'inline-flex items-center gap-1 rounded px-2 py-0.5',
                  n > WIP_DEFAULT && 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                )}
              >
                {n > WIP_DEFAULT && '⚠️'} {name}: WIP {n}/{WIP_DEFAULT}
              </span>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pb-4">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className="flex w-64 flex-shrink-0 flex-col gap-2"
              >
                <header className="flex items-center gap-2 rounded bg-muted/50 px-3 py-2 text-sm">
                  <span>{col.icon}</span>
                  <span className="font-medium">{col.label}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {colTasks.length}
                  </span>
                </header>
                <div className="flex flex-col gap-2">
                  {colTasks.map((t) => (
                    <TaskCard key={t.id} task={t} />
                  ))}
                  {colTasks.length === 0 && (
                    <p className="rounded border border-dashed p-3 text-center text-xs text-muted-foreground">
                      (empty)
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}

function TaskCard({ task }: { task: Task }) {
  return (
    <article
      className={cn(
        'rounded border bg-card p-3 shadow-sm transition-shadow hover:shadow',
        task.isDeliverable && 'border-l-4 border-l-indigo-500'
      )}
    >
      <p className="text-xs font-mono text-muted-foreground">{task.taskKey}</p>
      <p className="mt-0.5 text-sm font-medium">{task.title}</p>
      <footer className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        {task.assigneeName && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
            👤 {task.assigneeName}
          </span>
        )}
        {task.isDeliverable && (
          <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 text-indigo-700 dark:text-indigo-300">
            🎯 deliverable
          </span>
        )}
        {task.tags.slice(0, 2).map((tag) => (
          <span
            key={tag}
            className="rounded bg-muted/50 px-1.5 py-0.5 text-muted-foreground"
          >
            {tag}
          </span>
        ))}
      </footer>
    </article>
  );
}
