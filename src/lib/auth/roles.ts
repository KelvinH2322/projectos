/**
 * Built-in role definitions + permission resolution.
 *
 * Source: docs/spec-v2/03-ROLES-AND-PERMISSIONS.md
 *
 * Each role defines:
 *   - permissions[]      — explicit grants (e.g., "tasks:read")
 *   - allowedTools[]     — MCP tool names this role can invoke
 *   - allowedResources[] — MCP resource URI patterns
 *
 * Resolution rules:
 *   1. Multi-role participant: UNION of all role permissions
 *   2. HARD-DENY list cannot be granted to agents regardless of role
 *   3. Wildcard `*:*` only via builtin admin role
 *   4. Pattern permissions (`documents:read:docs/**`) match by prefix
 */

export interface RoleDefinition {
  slug: string;
  name: string;
  description: string;
  isBuiltin: boolean;
  /** Reference to another role this one extends (inherits permissions). */
  extendsRole?: string;
  /** Explicit permissions in `resource:action` form. */
  permissions: readonly string[];
  /** MCP tool names allowed for this role. */
  allowedTools: readonly string[];
  /** MCP resource URI patterns. */
  allowedResources: readonly string[];
  /** Free-text prompt template for MCP prompts/get. */
  promptTemplate?: string;
}

// ────────────────────────────────────────────────────────────────────
// HARD-DENY: never granted to agents, even via admin role
// (Humans-only operations + critical security boundaries)
// ────────────────────────────────────────────────────────────────────

export const AGENT_HARD_DENY: readonly string[] = [
  'decisions:approve',
  'manifest:write',
  'audit:read',
  'audit:write',
  'roles:write',
  'members:write',
  'members:delete',
  'documents:delete',
  'projects:delete',
  'tasks:delete',
  'decisions:delete',
];

// ────────────────────────────────────────────────────────────────────
// 6 Built-in roles
// ────────────────────────────────────────────────────────────────────

export const PMO_ADVISOR_ROLE: RoleDefinition = {
  slug: 'pmo_advisor',
  name: 'PMO Advisor',
  description: 'PMP/Lean Project Advisor — watches governance violations',
  isBuiltin: true,
  permissions: [
    'projects:read',
    'tasks:read',
    'decisions:read',
    'documents:read',
    'kpis:read',
    'kpis:write',
    'channels:read',
    'messages:read',
    'messages:write',
    'violations:read',
    'violations:ack',
    'decisions:propose',
    'events:read',
    'members:read',
    'roles:read',
    'manifest:read',
  ],
  allowedTools: [
    'post_message',
    'reply_in_thread',
    'post_advice',
    'propose_decision',
    'acknowledge_violation',
    'record_measurement',
  ],
  allowedResources: [
    'projectos://projects/{id}/state',
    'projectos://projects/{id}/violations',
    'projectos://projects/{id}/tasks',
    'projectos://projects/{id}/decisions',
    'projectos://projects/{id}/kpis',
    'projectos://projects/{id}/events',
    'projectos://projects/{id}/docs/pmo/**',
  ],
};

export const QA_REVIEWER_ROLE: RoleDefinition = {
  slug: 'qa_reviewer',
  name: 'QA Reviewer',
  description: 'Quality Gate Reviewer — enforces test coverage, security findings',
  isBuiltin: true,
  permissions: [
    'projects:read',
    'tasks:read',
    'decisions:read',
    'decisions:vote',
    'documents:read',
    'kpis:read',
    'kpis:write',
    'channels:read',
    'messages:write',
    'violations:read',
    'events:read',
    'members:read',
    'roles:read',
    'manifest:read',
  ],
  allowedTools: [
    'post_message',
    'reply_in_thread',
    'post_advice',
    'vote_on_decision',
    'record_measurement',
  ],
  allowedResources: [
    'projectos://projects/{id}/state',
    'projectos://projects/{id}/tasks',
    'projectos://projects/{id}/decisions',
    'projectos://projects/{id}/kpis',
    'projectos://projects/{id}/docs/tests/**',
  ],
};

export const ARCHITECT_ROLE: RoleDefinition = {
  slug: 'architect',
  name: 'Architect',
  description: 'System Architecture Advisor — reviews tech decisions, ADRs',
  isBuiltin: true,
  permissions: [
    'projects:read',
    'tasks:read',
    'decisions:read',
    'decisions:propose',
    'decisions:vote',
    'documents:read',
    'documents:propose',
    'kpis:read',
    'channels:read',
    'messages:write',
    'violations:read',
    'events:read',
    'members:read',
    'roles:read',
    'manifest:read',
  ],
  allowedTools: [
    'post_message',
    'reply_in_thread',
    'post_advice',
    'propose_decision',
    'vote_on_decision',
    'propose_document_edit',
  ],
  allowedResources: [
    'projectos://projects/{id}/state',
    'projectos://projects/{id}/decisions',
    'projectos://projects/{id}/docs/architecture/**',
    'projectos://projects/{id}/docs/decisions/**',
  ],
};

export const CODE_REVIEWER_ROLE: RoleDefinition = {
  slug: 'code_reviewer',
  name: 'Code Reviewer',
  description: 'Code Review Specialist — language-specific quality checks',
  isBuiltin: true,
  permissions: [
    'projects:read',
    'tasks:read',
    'decisions:read',
    'decisions:vote',
    'documents:read',
    'kpis:read',
    'channels:read',
    'messages:write',
    'violations:read',
    'events:read',
    'members:read',
    'roles:read',
    'manifest:read',
  ],
  allowedTools: [
    'post_message',
    'reply_in_thread',
    'post_advice',
    'vote_on_decision',
  ],
  allowedResources: [
    'projectos://projects/{id}/state',
    'projectos://projects/{id}/tasks',
    'projectos://projects/{id}/docs/standards/**',
  ],
};

export const SCRUM_MASTER_ROLE: RoleDefinition = {
  slug: 'scrum_master',
  name: 'Scrum Master',
  description: 'Agile Cadence Facilitator — sprint planning, retro',
  isBuiltin: true,
  permissions: [
    'projects:read',
    'tasks:read',
    'tasks:create', // retro action items only
    'decisions:read',
    'documents:read',
    'kpis:read',
    'kpis:write', // velocity
    'channels:read',
    'messages:write',
    'violations:read',
    'violations:ack', // WIP limit only — enforced in handler
    'events:read',
    'members:read',
    'roles:read',
    'manifest:read',
  ],
  allowedTools: [
    'post_message',
    'reply_in_thread',
    'post_advice',
    'create_task',
    'record_measurement',
    'acknowledge_violation',
  ],
  allowedResources: [
    'projectos://projects/{id}/state',
    'projectos://projects/{id}/tasks',
    'projectos://projects/{id}/events',
    'projectos://projects/{id}/kpis',
  ],
};

export const DOC_CURATOR_ROLE: RoleDefinition = {
  slug: 'doc_curator',
  name: 'Documentation Curator',
  description: 'Keep docs synchronized with reality',
  isBuiltin: true,
  permissions: [
    'projects:read',
    'tasks:read',
    'decisions:read',
    'documents:read',
    'documents:propose',
    'documents:write', // index/TOC only — enforced in handler
    'channels:read',
    'messages:write',
    'events:read',
    'members:read',
    'roles:read',
    'manifest:read',
  ],
  allowedTools: [
    'post_message',
    'reply_in_thread',
    'post_advice',
    'propose_document_edit',
  ],
  allowedResources: [
    'projectos://projects/{id}/docs/**',
  ],
};

// ────────────────────────────────────────────────────────────────────
// Registry
// ────────────────────────────────────────────────────────────────────

export const BUILTIN_ROLES: readonly RoleDefinition[] = [
  PMO_ADVISOR_ROLE,
  QA_REVIEWER_ROLE,
  ARCHITECT_ROLE,
  CODE_REVIEWER_ROLE,
  SCRUM_MASTER_ROLE,
  DOC_CURATOR_ROLE,
] as const;

const BUILTIN_BY_SLUG = new Map(BUILTIN_ROLES.map((r) => [r.slug, r]));

export function findBuiltinRole(slug: string): RoleDefinition | undefined {
  return BUILTIN_BY_SLUG.get(slug);
}

// ────────────────────────────────────────────────────────────────────
// Permission resolver
// ────────────────────────────────────────────────────────────────────

export type ParticipantType = 'human' | 'agent';

export interface PermissionCheck {
  granted: boolean;
  /** If denied, why. */
  reason?:
    | 'no_roles'
    | 'unknown_role'
    | 'permission_not_granted'
    | 'agent_hard_deny';
  matchedRole?: string;
  matchedPermission?: string;
}

/**
 * Check if a participant (with given roles) has a specific permission.
 *
 * @param participantType — agents are subject to HARD_DENY list
 * @param roleSlugs — roles assigned to this participant (built-in or custom)
 * @param permission — e.g., "tasks:write" or "documents:read:docs/foo.md"
 * @param customRoles — optional custom role definitions to merge in
 */
export function hasPermission(
  participantType: ParticipantType,
  roleSlugs: readonly string[],
  permission: string,
  customRoles: readonly RoleDefinition[] = []
): PermissionCheck {
  if (roleSlugs.length === 0) {
    return { granted: false, reason: 'no_roles' };
  }

  // Agents: check HARD-DENY first (cannot be overridden by any role)
  if (
    participantType === 'agent' &&
    AGENT_HARD_DENY.includes(permission)
  ) {
    return { granted: false, reason: 'agent_hard_deny' };
  }

  // Special: admin role grants everything except HARD-DENY for agents
  if (roleSlugs.includes('admin')) {
    return {
      granted: true,
      matchedRole: 'admin',
      matchedPermission: '*:*',
    };
  }

  for (const slug of roleSlugs) {
    const role = findBuiltinRole(slug) ?? customRoles.find((r) => r.slug === slug);
    if (!role) continue;

    // Walk extends chain
    const chain = collectExtendsChain(role, customRoles);
    for (const r of chain) {
      for (const grantedPerm of r.permissions) {
        if (matchesPermission(grantedPerm, permission)) {
          return {
            granted: true,
            matchedRole: r.slug,
            matchedPermission: grantedPerm,
          };
        }
      }
    }
  }

  return { granted: false, reason: 'permission_not_granted' };
}

/**
 * Check if a role can invoke a specific tool. Combines tool whitelist
 * with permission check.
 */
export function canInvokeTool(
  participantType: ParticipantType,
  roleSlugs: readonly string[],
  toolName: string,
  customRoles: readonly RoleDefinition[] = []
): PermissionCheck {
  if (roleSlugs.length === 0) return { granted: false, reason: 'no_roles' };

  // Admin can invoke anything not on hard-deny tool list
  if (roleSlugs.includes('admin')) {
    return { granted: true, matchedRole: 'admin', matchedPermission: toolName };
  }

  for (const slug of roleSlugs) {
    const role = findBuiltinRole(slug) ?? customRoles.find((r) => r.slug === slug);
    if (!role) continue;

    const chain = collectExtendsChain(role, customRoles);
    for (const r of chain) {
      if (r.allowedTools.includes(toolName)) {
        return { granted: true, matchedRole: r.slug, matchedPermission: toolName };
      }
    }
  }

  return { granted: false, reason: 'permission_not_granted' };
}

// ────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────

/**
 * Resolve a role definition + all its ancestors via `extends`.
 * Returns child-first order so child perms can shadow if needed.
 */
function collectExtendsChain(
  role: RoleDefinition,
  customRoles: readonly RoleDefinition[]
): RoleDefinition[] {
  const seen = new Set<string>();
  const chain: RoleDefinition[] = [];
  let current: RoleDefinition | undefined = role;
  while (current && !seen.has(current.slug)) {
    seen.add(current.slug);
    chain.push(current);
    if (!current.extendsRole) break;
    current =
      findBuiltinRole(current.extendsRole) ??
      customRoles.find((r) => r.slug === current!.extendsRole);
  }
  return chain;
}

/**
 * Match a granted permission against a requested one.
 * Supports:
 *   - exact: "tasks:read" matches "tasks:read"
 *   - resource wildcard: "tasks:*" matches "tasks:read", "tasks:write", etc.
 *   - action wildcard: "*:read" matches "tasks:read", "decisions:read", etc.
 *   - full wildcard: "*:*" matches anything
 *   - pattern suffix: "documents:read:docs/**" matches "documents:read:docs/foo.md"
 */
function matchesPermission(granted: string, requested: string): boolean {
  if (granted === requested) return true;
  if (granted === '*:*') return true;

  // Action wildcard like "tasks:*"
  if (granted.endsWith(':*')) {
    const prefix = granted.slice(0, -1); // "tasks:"
    return requested.startsWith(prefix);
  }

  // Resource wildcard like "*:read"
  if (granted.startsWith('*:')) {
    const suffix = granted.slice(1); // ":read"
    return requested.endsWith(suffix);
  }

  // Pattern suffix "documents:read:docs/**"
  if (granted.endsWith('**')) {
    const prefix = granted.slice(0, -2); // "documents:read:docs/"
    return requested.startsWith(prefix);
  }

  return false;
}
