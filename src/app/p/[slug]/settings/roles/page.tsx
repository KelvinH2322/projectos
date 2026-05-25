import { SettingsNav } from '@/components/settings/SettingsNav';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { BUILTIN_ROLES } from '@/lib/auth/roles';
import {
  getAllRoles,
  getEffectivePermissions,
  getEffectiveTools,
  resolveCustomRoles,
} from '@/lib/auth/custom-roles';
import { cn } from '@/lib/utils';
import type { RoleDefinition } from '@/lib/auth/roles';
import type { CustomRoleRow } from '@/lib/settings/types';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function RolesPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getSettingsStore();
  const customRoleRows = await store.listCustomRoles(DEMO_SETTINGS_PROJECT_ID);

  // Convert CustomRoleRow → RoleDefinition for display
  const customDefs = customRoleRows.map(rowToDefinition);
  const { roles: allRoles, warnings } = getAllRoles(customDefs);

  return (
    <>
      <SettingsNav projectSlug={slug} active="roles" />
      <main className="flex-1 overflow-y-auto p-6">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold">Roles</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {BUILTIN_ROLES.length} built-in + {customRoleRows.length} custom role
            {customRoleRows.length !== 1 ? 's' : ''}
          </p>
        </header>

        {warnings.length > 0 && (
          <div className="mb-4 space-y-1">
            {warnings.map((w, i) => (
              <div
                key={i}
                className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400"
              >
                {w}
              </div>
            ))}
          </div>
        )}

        {/* ── Built-in Roles ─────────────────────────── */}
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
            Built-in Roles
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BUILTIN_ROLES.map((role) => (
              <RoleCard
                key={role.slug}
                role={role}
                allRoles={allRoles}
                isBuiltin
              />
            ))}
          </div>
        </section>

        {/* ── Custom Roles ───────────────────────────── */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase text-muted-foreground">
              Custom Roles
            </h2>
            <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              Define in manifest.yaml
            </span>
          </div>

          {customRoleRows.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-muted/20 p-8 text-center">
              <p className="text-sm text-muted-foreground">
                No custom roles defined yet.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Add a <code className="rounded bg-muted px-1">custom_roles</code> section
                to your <code className="rounded bg-muted px-1">manifest.yaml</code> to
                create specialized agent roles.
              </p>
              <pre className="mx-auto mt-4 max-w-md rounded bg-muted p-3 text-left text-xs">
{`custom_roles:
  - slug: my_role
    name: "My Custom Role"
    extends: qa_reviewer
    additional_permissions:
      - tasks:read
      - kpis:write
    additional_tools:
      - record_measurement`}
              </pre>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {customDefs.map((role) => (
                <RoleCard
                  key={role.slug}
                  role={role}
                  allRoles={allRoles}
                  isBuiltin={false}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}

// ────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────

function RoleCard({
  role,
  allRoles,
  isBuiltin,
}: {
  role: RoleDefinition;
  allRoles: readonly RoleDefinition[];
  isBuiltin: boolean;
}) {
  const effectivePerms = getEffectivePermissions(role.slug, allRoles);
  const effectiveTools = getEffectiveTools(role.slug, allRoles);

  return (
    <article className="flex flex-col rounded-lg border bg-card p-4">
      <header className="mb-2 flex items-start justify-between">
        <div>
          <h3 className="font-semibold">{role.name}</h3>
          <p className="text-xs text-muted-foreground font-mono">{role.slug}</p>
        </div>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-medium',
            isBuiltin
              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
              : 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
          )}
        >
          {isBuiltin ? 'built-in' : 'custom'}
        </span>
      </header>

      <p className="mb-3 flex-1 text-sm text-muted-foreground line-clamp-2">
        {role.description}
      </p>

      {role.extendsRole && (
        <div className="mb-2 flex items-center gap-1 text-xs">
          <span className="text-muted-foreground">extends</span>
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono">
            {role.extendsRole}
          </span>
        </div>
      )}

      <div className="flex items-center gap-4 border-t pt-2 text-xs text-muted-foreground">
        <span title={effectivePerms.join('\n')}>
          🔑 {effectivePerms.length} permission{effectivePerms.length !== 1 ? 's' : ''}
        </span>
        <span title={effectiveTools.join('\n')}>
          🔧 {effectiveTools.length} tool{effectiveTools.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Expandable permission list */}
      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
          View permissions
        </summary>
        <div className="mt-1 max-h-32 overflow-y-auto rounded bg-muted/50 p-2">
          <ul className="space-y-0.5">
            {effectivePerms.map((p) => {
              const isOwn = role.permissions.includes(p);
              return (
                <li
                  key={p}
                  className={cn(
                    'font-mono text-xs',
                    isOwn ? 'text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {isOwn ? '●' : '○'} {p}
                </li>
              );
            })}
          </ul>
        </div>
      </details>

      <details className="mt-1">
        <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
          View tools
        </summary>
        <div className="mt-1 max-h-24 overflow-y-auto rounded bg-muted/50 p-2">
          <ul className="space-y-0.5">
            {effectiveTools.map((t) => {
              const isOwn = role.allowedTools.includes(t);
              return (
                <li
                  key={t}
                  className={cn(
                    'font-mono text-xs',
                    isOwn ? 'text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {isOwn ? '●' : '○'} {t}
                </li>
              );
            })}
          </ul>
        </div>
      </details>
    </article>
  );
}

// ────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────

function rowToDefinition(row: CustomRoleRow): RoleDefinition {
  return {
    slug: row.slug,
    name: row.name,
    description: row.description ?? `Custom role: ${row.name}`,
    isBuiltin: false,
    extendsRole: row.extendsRole,
    permissions: row.permissions,
    allowedTools: row.tools,
    allowedResources: [],
    promptTemplate: row.promptTemplate,
  };
}
