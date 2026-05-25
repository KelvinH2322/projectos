import { SettingsNav } from '@/components/settings/SettingsNav';
import { AddAgentForm } from '@/components/settings/AddAgentForm';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { cn } from '@/lib/utils';
import { createAgentAction } from './actions';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function AgentsPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getSettingsStore();
  const agents = await store.listAgents(DEMO_SETTINGS_PROJECT_ID);
  const create = createAgentAction.bind(null, slug);

  return (
    <>
      <SettingsNav projectSlug={slug} active="agents" />
      <main className="flex-1 overflow-y-auto p-6">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Agents</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {agents.length} MCP agent{agents.length === 1 ? '' : 's'} connected to this project
            </p>
          </div>
        </header>

        <section className="space-y-3">
          {agents.map((a) => (
            <article
              key={a.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-4"
            >
              <span className="text-2xl">🤖</span>
              <div className="flex-1">
                <p className="font-medium">{a.displayName}</p>
                <p className="text-xs text-muted-foreground">
                  slug: <code>{a.slug}</code> · vendor: {a.vendor}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {a.roles.map((r) => (
                    <span
                      key={r}
                      className={cn(
                        'rounded px-2 py-0.5 text-xs',
                        a.rolePrimaryFor.includes(r)
                          ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {a.rolePrimaryFor.includes(r) && '★ '}{r}
                    </span>
                  ))}
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">
                  Key: <code>{a.apiKeyPrefix}…</code>
                </p>
                <p className="text-xs text-muted-foreground">
                  Cost (30d): ${a.monthlyCostUsd.toFixed(2)}
                </p>
              </div>
              <span
                className={cn(
                  'rounded px-2 py-0.5 text-xs',
                  a.status === 'connected' && 'bg-green-500/10 text-green-700 dark:text-green-300',
                  a.status === 'idle' && 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
                  a.status === 'offline' && 'bg-muted text-muted-foreground'
                )}
              >
                ● {a.status}
              </span>
            </article>
          ))}
        </section>

        <div className="mt-6">
          <AddAgentForm projectSlug={slug} createAction={create} />
        </div>

        <div className="mt-6 rounded border bg-muted/30 p-4 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">★ = Primary for role (audit fix #1)</p>
          <p className="mt-1">
            When user @mentions a role, ONLY the primary agent is notified. Backup agents (no ★)
            don&apos;t fire — prevents duplicate replies when multiple agents share a role.
          </p>
        </div>
      </main>
    </>
  );
}
