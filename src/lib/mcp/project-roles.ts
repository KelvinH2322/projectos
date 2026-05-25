/**
 * Project Role Resolver for MCP Dispatcher — Vòng 2 Tuần 8
 *
 * Loads custom roles from the project's settings store and converts them
 * to RoleDefinition[] for use in CallerContext.customRoles.
 *
 * Usage in MCP server route handler:
 *   const customRoles = await resolveProjectCustomRoles(projectId);
 *   const ctx: CallerContext = { ...baseCtx, customRoles };
 *   await dispatchTool(registry, toolName, input, ctx);
 */

import type { RoleDefinition } from '@/lib/auth/roles';
import type { SettingsStore } from '@/lib/settings/store';
import type { CustomRoleRow } from '@/lib/settings/types';

/**
 * Load custom roles for a project and convert to RoleDefinition[].
 */
export async function resolveProjectCustomRoles(
  store: SettingsStore,
  projectId: string
): Promise<RoleDefinition[]> {
  const rows = await store.listCustomRoles(projectId);
  return rows.map(rowToRoleDefinition);
}

function rowToRoleDefinition(row: CustomRoleRow): RoleDefinition {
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
