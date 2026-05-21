/**
 * Custom Role Permission Allow-list
 *
 * Source: docs/spec-v2/03-ROLES-AND-PERMISSIONS.md §Permission Allow-list
 *
 * Custom roles defined in manifest.yaml can ONLY grant permissions
 * from this allow-list. Any permission not listed is rejected by the
 * manifest validator.
 *
 * This prevents project admins from accidentally creating "super agent"
 * roles that bypass the human-only constraint on critical actions
 * (decisions:approve, manifest:write, audit:read, etc.).
 */

export const CUSTOM_ROLE_ALLOWED_PERMISSIONS: readonly string[] = [
  // ─── Read permissions (always safe) ───
  'projects:read',
  'tasks:read',
  'decisions:read',
  'documents:read',
  'kpis:read',
  'channels:read',
  'messages:read',
  'members:read',
  'roles:read',
  'manifest:read',
  'violations:read',
  'events:read',

  // ─── Scoped write (explicit + safe) ───
  'messages:write',         // Channels still scoped to role's channels
  'tasks:create',
  'tasks:update',           // Per-task ownership enforced in app code
  'decisions:propose',
  'decisions:vote',
  'documents:propose',      // Proposed edits — human approves
  'kpis:write',
  'measurements:write',
  'violations:ack',         // Acknowledge with reason
];

export const CUSTOM_ROLE_ALLOWED_PATTERNS: readonly string[] = [
  // Pattern permissions — must end with `:**` and refer to docs paths
  'documents:read:docs/**',
  'documents:propose:docs/**',
  'documents:read:docs/certifications/**',
  'documents:propose:docs/certifications/**',
];

/**
 * HARD-DENY: permissions that custom roles can NEVER grant, even if listed.
 * These are reserved for admin/human-only operations.
 */
export const CUSTOM_ROLE_FORBIDDEN_PERMISSIONS: readonly string[] = [
  // Human-only decisions
  'decisions:approve',
  // System governance
  'manifest:write',
  'audit:read',
  'audit:write',
  'roles:write',
  'members:write',
  'members:delete',
  // Direct destructive operations
  'documents:write',
  'documents:delete',
  'projects:write',
  'projects:delete',
  'tasks:delete',
  'decisions:delete',
  'messages:delete',
  // Wildcards (anti-escalation)
  '*:*',
  'admin:*',
  '*:write',
  '*:delete',
];

export type PermissionCheckResult = {
  ok: boolean;
  errors: string[];
};

/**
 * Validate that an array of permissions is safe for use in a custom role.
 * Returns errors (empty if valid).
 */
export function validateCustomRolePermissions(
  roleSlug: string,
  permissions: readonly string[]
): PermissionCheckResult {
  const errors: string[] = [];

  for (const perm of permissions) {
    // Reject HARD-DENY first
    if (CUSTOM_ROLE_FORBIDDEN_PERMISSIONS.includes(perm)) {
      errors.push(
        `Custom role "${roleSlug}" cannot grant "${perm}" — this is reserved for admin/human-only operations. ` +
          `See docs/spec-v2/03-ROLES-AND-PERMISSIONS.md for the allow-list.`
      );
      continue;
    }

    // Check allow-list (exact or pattern)
    const isExact = CUSTOM_ROLE_ALLOWED_PERMISSIONS.includes(perm);
    const matchesPattern = CUSTOM_ROLE_ALLOWED_PATTERNS.some((pattern) => {
      // Patterns end with '**'. Strip the wildcard, keep the prefix.
      if (!pattern.endsWith('**')) return false;
      const prefix = pattern.slice(0, -2); // "documents:read:docs/"
      return perm.startsWith(prefix) && perm.length > prefix.length;
    });

    if (!isExact && !matchesPattern) {
      errors.push(
        `Custom role "${roleSlug}" requests unknown permission "${perm}". ` +
          `Only permissions in the allow-list are accepted. ` +
          `See docs/spec-v2/03-ROLES-AND-PERMISSIONS.md.`
      );
    }
  }

  return { ok: errors.length === 0, errors };
}
