import Link from 'next/link';
import { getProjectStore } from '@/lib/project/demo-seed';
import { getSettingsStore } from '@/lib/settings/demo-seed';
import { AppHeader } from '@/components/AppHeader';
import { cn } from '@/lib/utils';
import type { ProjectSummary } from '@/lib/project/types';
import type { WorkspaceMemberRow } from '@/lib/settings/types';

export default async function WorkspaceSettingsPage() {
  const store = getProjectStore();
  const workspaces = await store.listWorkspaces();
  const ws = workspaces[0]; // Single workspace for now

  if (!ws) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <main className="flex flex-1 items-center justify-center">
          <p className="text-muted-foreground">No workspace found.</p>
        </main>
      </div>
    );
  }

  const settingsStore = getSettingsStore();
  const allProjects = await store.listProjects(ws.id);
  const wsMembers = await settingsStore.listWorkspaceMembers(ws.id);
  const active = allProjects.filter((p) => p.status === 'active');
  const paused = allProjects.filter((p) => p.status === 'paused');
  const archived = allProjects.filter((p) => p.status === 'archived');

  // Aggregate stats across active projects
  let totalTasks = 0;
  let totalViolations = 0;
  for (const p of active) {
    const tasks = await store.listTasks(p.id);
    totalTasks += tasks.length;
    const violations = await store.listActiveViolations(p.id);
    totalViolations += violations.length;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-4xl space-y-8">
          {/* ── Workspace Header ─────────────────────────── */}
          <header>
            <h1 className="text-3xl font-semibold">Workspace Settings</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your workspace, view projects, and members
            </p>
          </header>

          {/* ── General Info ─────────────────────────────── */}
          <section className="rounded-lg border bg-card">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold">General</h2>
            </div>
            <div className="space-y-4 px-6 py-5">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-lg border bg-muted text-3xl">
                  {ws.iconEmoji ?? '🏢'}
                </span>
                <div>
                  <p className="text-xl font-semibold">{ws.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Slug: <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{ws.slug}</code>
                  </p>
                </div>
              </div>
              {ws.description && (
                <p className="text-sm text-muted-foreground">{ws.description}</p>
              )}
              <div className="flex gap-6 text-sm">
                <StatPill label="Active projects" value={active.length} />
                <StatPill label="Total tasks" value={totalTasks} />
                <StatPill
                  label="Active violations"
                  value={totalViolations}
                  tone={totalViolations > 0 ? 'warn' : 'ok'}
                />
              </div>
            </div>
          </section>

          {/* ── Projects ─────────────────────────────────── */}
          <section className="rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-lg font-semibold">
                Projects ({allProjects.length})
              </h2>
              <Link
                href="/portfolio"
                className="text-sm text-muted-foreground hover:underline"
              >
                Open portfolio →
              </Link>
            </div>
            <div className="divide-y">
              {allProjects.length === 0 && (
                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No projects yet. Create your first project to get started.
                </p>
              )}
              {allProjects.map((p) => (
                <ProjectRow key={p.id} project={p} />
              ))}
            </div>
          </section>

          {/* ── Members ─────────────────────────────────── */}
          <section className="rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-lg font-semibold">
                Members ({wsMembers.length})
              </h2>
              <button
                disabled
                className="rounded-md border px-3 py-1.5 text-sm opacity-50"
              >
                + Invite member
              </button>
            </div>
            <div className="divide-y">
              {wsMembers.length === 0 && (
                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No members yet.
                </p>
              )}
              {wsMembers.map((m) => (
                <MemberRow key={m.id} member={m} />
              ))}
            </div>
          </section>

          {/* ── Danger Zone ──────────────────────────────── */}
          <section className="rounded-lg border border-destructive/20 bg-card">
            <div className="border-b border-destructive/20 px-6 py-4">
              <h2 className="text-lg font-semibold text-destructive">Danger Zone</h2>
            </div>
            <div className="flex items-center justify-between px-6 py-5">
              <div>
                <p className="font-medium">Delete workspace</p>
                <p className="text-sm text-muted-foreground">
                  Permanently delete this workspace and all its projects. This cannot be undone.
                </p>
              </div>
              <button
                disabled
                className="rounded border border-destructive/30 px-4 py-2 text-sm text-destructive opacity-50"
              >
                Delete workspace
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────

function StatPill({
  label,
  value,
  tone = 'ok',
}: {
  label: string;
  value: number;
  tone?: 'ok' | 'warn';
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold',
          tone === 'warn'
            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
            : 'bg-primary/10 text-primary'
        )}
      >
        {value}
      </span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  active: {
    label: 'Active',
    className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  },
  paused: {
    label: 'Paused',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  },
  archived: {
    label: 'Archived',
    className: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400',
  },
};

const ROLE_BADGE: Record<string, { className: string }> = {
  owner: { className: 'bg-primary/10 text-primary' },
  admin: { className: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' },
  member: { className: 'bg-muted text-muted-foreground' },
};

function MemberRow({ member }: { member: WorkspaceMemberRow }) {
  const badge = ROLE_BADGE[member.role] ?? ROLE_BADGE.member;
  return (
    <div className="flex items-center gap-3 px-6 py-4">
      <span className="text-2xl">👤</span>
      <div className="flex-1">
        <p className="font-medium">{member.displayName}</p>
        <p className="text-sm text-muted-foreground">{member.email}</p>
      </div>
      <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', badge.className)}>
        {member.role}
      </span>
    </div>
  );
}

function ProjectRow({ project }: { project: ProjectSummary }) {
  const badge = STATUS_BADGE[project.status] ?? STATUS_BADGE.active;
  const isArchived = project.status === 'archived';

  return (
    <Link
      href={`/p/${project.slug}/dashboard`}
      className={cn(
        'flex items-center gap-4 px-6 py-4 transition-colors hover:bg-muted/50',
        isArchived && 'opacity-60'
      )}
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-lg border text-xl"
        style={project.colorHex ? { borderColor: project.colorHex } : undefined}
      >
        {project.iconEmoji ?? '📁'}
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{project.name}</p>
        {project.description && (
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {project.description}
          </p>
        )}
      </div>
      <span
        className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', badge.className)}
      >
        {badge.label}
      </span>
    </Link>
  );
}
