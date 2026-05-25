/**
 * Custom Role Resolver — Vòng 2 Tuần 8
 *
 * Converts manifest `custom_roles[]` (YAML format) into `RoleDefinition[]`
 * that the permission system can consume. Merges with built-in roles and
 * resolves `extends` chains.
 *
 * Flow:
 *   manifest.yaml → parseManifest() → CustomRole[] → resolveCustomRoles()
 *   → RoleDefinition[] → merge with BUILTIN_ROLES → getAllRoles()
 */

import type { CustomRole } from '@/lib/manifest/schema';
import { parseManifest } from '@/lib/manifest/schema';
import yaml from 'yaml';
import {
  type RoleDefinition,
  BUILTIN_ROLES,
  findBuiltinRole,
} from './roles';

// ────────────────────────────────────────────────────────────────────
// Core conversion
// ────────────────────────────────────────────────────────────────────

/**
 * Convert a single manifest CustomRole into a RoleDefinition.
 *
 * If the custom role `extends` a built-in or another custom role, the
 * permissions, tools, and resources from the base are NOT duplicated here —
 * the extends chain is resolved at permission-check time by `collectExtendsChain()`.
 *
 * The `additional_permissions` and `additional_tools` from manifest become
 * the role's own permissions/tools. The base's perms come via `extendsRole`.
 */
export function customRoleToDefinition(cr: CustomRole): RoleDefinition {
  return {
    slug: cr.slug,
    name: cr.name,
    description: cr.description ?? `Custom role: ${cr.name}`,
    isBuiltin: false,
    extendsRole: cr.extends,
    permissions: cr.additional_permissions,
    allowedTools: cr.additional_tools,
    allowedResources: [], // Custom roles don't define MCP resource patterns (yet)
    promptTemplate: cr.prompt_template,
  };
}

/**
 * Convert an array of manifest CustomRole[] into RoleDefinition[].
 */
export function resolveCustomRoles(customRoles: readonly CustomRole[]): RoleDefinition[] {
  return customRoles.map(customRoleToDefinition);
}

// ────────────────────────────────────────────────────────────────────
// From manifest text
// ────────────────────────────────────────────────────────────────────

export type ResolveResult =
  | {
      ok: true;
      customRoles: RoleDefinition[];
      rawCustomRoles: CustomRole[];
    }
  | {
      ok: false;
      errors: string[];
    };

/**
 * Parse manifest YAML text and extract custom roles as RoleDefinition[].
 * Returns errors if YAML is invalid or validation fails.
 */
export function resolveCustomRolesFromManifest(manifestText: string): ResolveResult {
  if (!manifestText.trim()) {
    return { ok: true, customRoles: [], rawCustomRoles: [] };
  }

  let parsed: unknown;
  try {
    parsed = yaml.parse(manifestText);
  } catch (e) {
    return {
      ok: false,
      errors: [`YAML parse error: ${e instanceof Error ? e.message : String(e)}`],
    };
  }

  const result = parseManifest(parsed);
  if (!result.ok) {
    return { ok: false, errors: result.errors };
  }

  const rawCustomRoles = result.manifest.custom_roles;
  const customRoles = resolveCustomRoles(rawCustomRoles);

  return { ok: true, customRoles, rawCustomRoles };
}

// ────────────────────────────────────────────────────────────────────
// Merge helpers
// ────────────────────────────────────────────────────────────────────

/**
 * Merge built-in roles with custom roles.
 * Custom roles with the same slug as a built-in are REJECTED (no override).
 * Returns the combined list + any warnings.
 */
export function getAllRoles(
  customRoles: readonly RoleDefinition[]
): { roles: RoleDefinition[]; warnings: string[] } {
  const warnings: string[] = [];
  const merged: RoleDefinition[] = [...BUILTIN_ROLES];

  for (const cr of customRoles) {
    if (findBuiltinRole(cr.slug)) {
      warnings.push(
        `Custom role "${cr.slug}" shadows built-in role — skipped. ` +
        `Choose a different slug.`
      );
      continue;
    }

    // Check that extends target exists (built-in or earlier custom)
    if (cr.extendsRole) {
      const baseExists =
        findBuiltinRole(cr.extendsRole) !== undefined ||
        merged.some((r) => r.slug === cr.extendsRole);

      if (!baseExists) {
        warnings.push(
          `Custom role "${cr.slug}" extends unknown role "${cr.extendsRole}". ` +
          `Extends chain will be incomplete.`
        );
      }
    }

    merged.push(cr);
  }

  return { roles: merged, warnings };
}

/**
 * Get effective permissions for a role by walking the extends chain.
 * Returns deduplicated, flattened list of all permissions.
 */
export function getEffectivePermissions(
  roleSlug: string,
  allRoles: readonly RoleDefinition[]
): string[] {
  const seen = new Set<string>();
  const perms: string[] = [];
  const visited = new Set<string>();

  let current = allRoles.find((r) => r.slug === roleSlug);
  while (current && !visited.has(current.slug)) {
    visited.add(current.slug);
    for (const p of current.permissions) {
      if (!seen.has(p)) {
        seen.add(p);
        perms.push(p);
      }
    }
    if (!current.extendsRole) break;
    current =
      findBuiltinRole(current.extendsRole) ??
      allRoles.find((r) => r.slug === current!.extendsRole);
  }

  return perms;
}

/**
 * Get effective allowed tools for a role by walking the extends chain.
 */
export function getEffectiveTools(
  roleSlug: string,
  allRoles: readonly RoleDefinition[]
): string[] {
  const seen = new Set<string>();
  const tools: string[] = [];
  const visited = new Set<string>();

  let current = allRoles.find((r) => r.slug === roleSlug);
  while (current && !visited.has(current.slug)) {
    visited.add(current.slug);
    for (const t of current.allowedTools) {
      if (!seen.has(t)) {
        seen.add(t);
        tools.push(t);
      }
    }
    if (!current.extendsRole) break;
    current =
      findBuiltinRole(current.extendsRole) ??
      allRoles.find((r) => r.slug === current!.extendsRole);
  }

  return tools;
}
