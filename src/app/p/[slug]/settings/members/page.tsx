import { SettingsNav } from '@/components/settings/SettingsNav';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function MembersPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getSettingsStore();
  const members = await store.listMembers(DEMO_SETTINGS_PROJECT_ID);

  return (
    <>
      <SettingsNav projectSlug={slug} active="members" />
      <main className="flex-1 overflow-y-auto p-6">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Members</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {members.length} human{members.length === 1 ? '' : 's'} in this project
            </p>
          </div>
          <Button>+ Invite member</Button>
        </header>

        <div className="space-y-3">
          {members.map((m) => (
            <article
              key={m.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-4"
            >
              <span className="text-2xl">👤</span>
              <div className="flex-1">
                <p className="font-medium">{m.displayName}</p>
                <p className="text-sm text-muted-foreground">{m.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {m.roles.map((role) => (
                  <span
                    key={role}
                    className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                  >
                    {role}
                  </span>
                ))}
              </div>
              <span
                className={cn(
                  'rounded px-2 py-0.5 text-xs',
                  m.status === 'online' && 'bg-green-500/10 text-green-700 dark:text-green-300',
                  m.status === 'idle' && 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
                  m.status === 'offline' && 'bg-muted text-muted-foreground'
                )}
              >
                ● {m.status}
              </span>
              <Button variant="outline" size="sm">
                Edit roles
              </Button>
            </article>
          ))}
        </div>

        <p className="mt-6 text-xs text-muted-foreground">
          ℹ️ Invite via email + persistent membership are deferred to Vòng 2.
          This is a demo seed for now.
        </p>
      </main>
    </>
  );
}
