import { SettingsNav } from '@/components/settings/SettingsNav';
import { AddAgentForm } from '@/components/settings/AddAgentForm';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { BUILTIN_ROLES } from '@/lib/auth/roles';
import {
  getAllRoles,
  getEffectivePermissions,
  getEffectiveTools,
} from '@/lib/auth/custom-roles';
import { cn } from '@/lib/utils';
import { createAgentAction } from './actions';
import type { RoleDefinition } from '@/lib/auth/roles';
import type { CustomRoleRow } from '@/lib/settings/types';

interface PageProps {
  params: Promise<{ slug: string }>;
}

function rowToRoleDef(row: CustomRoleRow): RoleDefinition {
  return {
    slug: row.slug,
    name: row.name,
    description: row.description ?? '',
    isBuiltin: false,
    extendsRole: row.extendsRole,
    permissions: row.permissions,
    allowedTools: row.tools,
    allowedResources: [],
    promptTemplate: row.promptTemplate,
  };
}

export default async function AgentsPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getSettingsStore();
  const agents = await store.listAgents(DEMO_SETTINGS_PROJECT_ID);
  const customRoleRows = await store.listCustomRoles(DEMO_SETTINGS_PROJECT_ID);
  const customDefs = customRoleRows.map(rowToRoleDef);
  const { roles: allRoles } = getAllRoles(customDefs);
  const customSlugs = new Set(customRoleRows.map((r) => r.slug));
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
                  {a.roles.map((r) => {
                    const isCustom = customSlugs.has(r);
                    const isPrimary = a.rolePrimaryFor.includes(r);
                    return (
                      <span
                        key={r}
                        className={cn(
                          'rounded px-2 py-0.5 text-xs',
                          isPrimary
                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                            : isCustom
                              ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300'
                              : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {isPrimary && '★ '}{r}{isCustom && ' ✦'}
                      </span>
                    );
                  })}
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                    Effective permissions
                  </summary>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(() => {
                      const perms = new Set<string>();
                      for (const r of a.roles) {
                        for (const p of getEffectivePermissions(r, allRoles)) {
                          perms.add(p);
                        }
                      }
                      return [...perms].slice(0, 20).map((p) => (
                        <span key={p} className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {p}
                        </span>
                      ));
                    })()}
                  </div>
                </details>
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
          <p className="font-medium text-foreground">Legend</p>
          <p className="mt-1">
            <span className="text-indigo-700 dark:text-indigo-300">★</span> = Primary for role (audit fix #1) — only this agent fires on @mention.
          </p>
          <p className="mt-0.5">
            <span className="text-purple-700 dark:text-purple-300">✦</span> = Custom role (defined in manifest.yaml).
          </p>
        </div>
      </main>
    </>
  );
}
