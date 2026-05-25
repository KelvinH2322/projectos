import Link from 'next/link';
import { getProjectStore } from '@/lib/project/demo-seed';
import { getCurrentUser } from '@/lib/auth/session';
import { cn } from '@/lib/utils';

interface AppHeaderProps {
  activeProjectSlug?: string;
}

export async function AppHeader({ activeProjectSlug }: AppHeaderProps) {
  const store = getProjectStore();
  const [projects, workspaces, user] = await Promise.all([
    store.listProjects(),
    store.listWorkspaces(),
    getCurrentUser(),
  ]);
  const ws = workspaces[0];

  return (
    <header className="border-b bg-background">
      <div className="flex items-center gap-4 px-4 py-2">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span>🛰️</span>
          <span>ProjectOS</span>
        </Link>

        <span className="text-muted-foreground">/</span>

        {ws && (
          <>
            <span className="flex items-center gap-1.5 text-sm">
              <span>{ws.iconEmoji}</span>
              <span className="text-muted-foreground">{ws.name}</span>
            </span>
            <span className="text-muted-foreground">/</span>
          </>
        )}

        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-muted">
            <span>📁</span>
            <span className="font-medium">
              {activeProjectSlug
                ? projects.find((p) => p.slug === activeProjectSlug)?.name ?? 'Project'
                : 'Select project'}
            </span>
            <span className="ml-1 text-muted-foreground">▾</span>
          </summary>
          <ul className="absolute left-0 top-full z-50 mt-1 w-72 rounded-md border bg-popover p-1 shadow-lg">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  href={p.status === 'archived' ? `/p/${p.slug}/dashboard` : `/p/${p.slug}/dashboard`}
                  className={cn(
                    'flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted',
                    p.slug === activeProjectSlug && 'bg-muted font-medium',
                    p.status === 'archived' && 'opacity-60'
                  )}
                >
                  <span>{p.iconEmoji}</span>
                  <span className="flex-1">{p.name}</span>
                  {p.status === 'archived' && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                      archived
                    </span>
                  )}
                </Link>
              </li>
            ))}
            <li className="my-1 border-t" />
            <li>
              <Link
                href="/portfolio"
                className="block rounded px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted"
              >
                📊 Portfolio view
              </Link>
            </li>
            <li>
              <Link
                href="/workspace/settings"
                className="block rounded px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted"
              >
                ⚙️ Workspace settings
              </Link>
            </li>
          </ul>
        </details>

        <nav className="ml-auto flex items-center gap-1 text-sm sm:gap-3">
          <Link
            href="/conversation"
            className="rounded px-2 py-1 hover:bg-muted"
            title="Conversation"
          >
            <span className="sm:hidden">💬</span>
            <span className="hidden sm:inline">💬 Conversation</span>
          </Link>
          <Link
            href="/marketplace"
            className="rounded px-2 py-1 hover:bg-muted"
            title="Marketplace"
          >
            <span className="sm:hidden">🛒</span>
            <span className="hidden sm:inline">🛒 Marketplace</span>
          </Link>
          <Link
            href="/portfolio"
            className="rounded px-2 py-1 hover:bg-muted"
            title="Portfolio"
          >
            <span className="sm:hidden">🏠</span>
            <span className="hidden sm:inline">🏠 Portfolio</span>
          </Link>
          {user && (
            <div className="flex items-center gap-2 rounded-full border px-2 py-1 sm:px-3">
              <span className="text-sm">👤</span>
              <span className="hidden text-sm font-medium sm:inline">{user.name}</span>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
