/**
 * Custom role resolver tests — Vòng 2 Tuần 8
 */

import { describe, it, expect } from 'vitest';
import {
  customRoleToDefinition,
  resolveCustomRoles,
  resolveCustomRolesFromManifest,
  getAllRoles,
  getEffectivePermissions,
  getEffectiveTools,
} from '@/lib/auth/custom-roles';
import { BUILTIN_ROLES, findBuiltinRole } from '@/lib/auth/roles';
import type { CustomRole } from '@/lib/manifest/schema';

// ────────────────────────────────────────────────────────────────────
// Test data
// ────────────────────────────────────────────────────────────────────

const CERT_AUDITOR: CustomRole = {
  slug: 'cert_auditor',
  name: 'Certification Auditor',
  description: 'Manages EMC/safety certifications',
  extends: 'qa_reviewer',
  additional_permissions: [
    'documents:read:docs/certifications/emc-report.md',
    'kpis:write',
  ],
  additional_tools: ['record_measurement'],
  prompt_template: 'You review certification documents...',
  constraints: ['Only access docs/certifications/**'],
};

const HARDWARE_LEAD: CustomRole = {
  slug: 'hardware_lead',
  name: 'Hardware Lead',
  extends: 'architect',
  additional_permissions: ['tasks:create', 'kpis:write'],
  additional_tools: ['create_task', 'record_measurement'],
  constraints: [],
};

const STANDALONE_ROLE: CustomRole = {
  slug: 'observer',
  name: 'Observer',
  additional_permissions: ['projects:read', 'tasks:read'],
  additional_tools: [],
  constraints: [],
};

// ────────────────────────────────────────────────────────────────────
// customRoleToDefinition
// ────────────────────────────────────────────────────────────────────

describe('customRoleToDefinition', () => {
  it('converts a CustomRole with extends to RoleDefinition', () => {
    const rd = customRoleToDefinition(CERT_AUDITOR);
    expect(rd.slug).toBe('cert_auditor');
    expect(rd.name).toBe('Certification Auditor');
    expect(rd.isBuiltin).toBe(false);
    expect(rd.extendsRole).toBe('qa_reviewer');
    expect(rd.permissions).toEqual([
      'documents:read:docs/certifications/emc-report.md',
      'kpis:write',
    ]);
    expect(rd.allowedTools).toEqual(['record_measurement']);
    expect(rd.promptTemplate).toContain('certification documents');
  });

  it('converts a standalone role (no extends)', () => {
    const rd = customRoleToDefinition(STANDALONE_ROLE);
    expect(rd.slug).toBe('observer');
    expect(rd.extendsRole).toBeUndefined();
    expect(rd.permissions).toEqual(['projects:read', 'tasks:read']);
    expect(rd.allowedTools).toEqual([]);
  });

  it('sets isBuiltin to false', () => {
    const rd = customRoleToDefinition(HARDWARE_LEAD);
    expect(rd.isBuiltin).toBe(false);
  });
});

// ────────────────────────────────────────────────────────────────────
// resolveCustomRoles
// ────────────────────────────────────────────────────────────────────

describe('resolveCustomRoles', () => {
  it('converts array of CustomRole to RoleDefinition[]', () => {
    const result = resolveCustomRoles([CERT_AUDITOR, HARDWARE_LEAD]);
    expect(result).toHaveLength(2);
    expect(result[0].slug).toBe('cert_auditor');
    expect(result[1].slug).toBe('hardware_lead');
  });

  it('returns empty array for empty input', () => {
    expect(resolveCustomRoles([])).toEqual([]);
  });
});

// ────────────────────────────────────────────────────────────────────
// resolveCustomRolesFromManifest
// ────────────────────────────────────────────────────────────────────

describe('resolveCustomRolesFromManifest', () => {
  const VALID_MANIFEST = `
version: 1
project:
  name: TestProject
phases:
  - id: phase_1
    order: 1
    name: "Phase 1"
custom_roles:
  - slug: test_role
    name: Test Role
    extends: qa_reviewer
    additional_permissions:
      - tasks:read
      - kpis:write
    additional_tools:
      - record_measurement
`;

  it('parses valid manifest and returns custom roles', () => {
    const result = resolveCustomRolesFromManifest(VALID_MANIFEST);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.customRoles).toHaveLength(1);
      expect(result.customRoles[0].slug).toBe('test_role');
      expect(result.customRoles[0].extendsRole).toBe('qa_reviewer');
      expect(result.rawCustomRoles).toHaveLength(1);
    }
  });

  it('returns empty for manifest without custom_roles', () => {
    const minimal = `
version: 1
project:
  name: Minimal
phases:
  - id: p1
    order: 1
    name: Phase 1
`;
    const result = resolveCustomRolesFromManifest(minimal);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.customRoles).toHaveLength(0);
    }
  });

  it('returns empty for blank text', () => {
    const result = resolveCustomRolesFromManifest('');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.customRoles).toHaveLength(0);
    }
  });

  it('returns errors for invalid YAML', () => {
    const result = resolveCustomRolesFromManifest('{{{{invalid yaml');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toContain('YAML parse error');
    }
  });

  it('returns errors for invalid manifest schema', () => {
    const result = resolveCustomRolesFromManifest('version: 999');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it('rejects forbidden permissions in custom roles', () => {
    const manifest = `
version: 1
project:
  name: BadProject
phases:
  - id: p1
    order: 1
    name: Phase 1
custom_roles:
  - slug: evil_role
    name: Evil Role
    additional_permissions:
      - decisions:approve
    additional_tools: []
`;
    const result = resolveCustomRolesFromManifest(manifest);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes('decisions:approve'))).toBe(true);
    }
  });
});

// ────────────────────────────────────────────────────────────────────
// getAllRoles
// ────────────────────────────────────────────────────────────────────

describe('getAllRoles', () => {
  it('includes all built-in roles plus custom roles', () => {
    const customDefs = resolveCustomRoles([CERT_AUDITOR, STANDALONE_ROLE]);
    const { roles, warnings } = getAllRoles(customDefs);
    expect(roles.length).toBe(BUILTIN_ROLES.length + 2);
    expect(roles.some((r) => r.slug === 'cert_auditor')).toBe(true);
    expect(roles.some((r) => r.slug === 'observer')).toBe(true);
    expect(warnings).toHaveLength(0);
  });

  it('warns and skips custom role that shadows a built-in', () => {
    const shadow: CustomRole = {
      slug: 'architect', // shadows built-in
      name: 'Fake Architect',
      additional_permissions: ['tasks:read'],
      additional_tools: [],
      constraints: [],
    };
    const { roles, warnings } = getAllRoles(resolveCustomRoles([shadow]));
    expect(roles.length).toBe(BUILTIN_ROLES.length); // not added
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('shadows built-in');
  });

  it('warns when extends target does not exist', () => {
    const broken: CustomRole = {
      slug: 'broken_role',
      name: 'Broken',
      extends: 'nonexistent_base',
      additional_permissions: ['tasks:read'],
      additional_tools: [],
      constraints: [],
    };
    const { warnings } = getAllRoles(resolveCustomRoles([broken]));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('extends unknown role');
  });

  it('returns empty warnings for valid custom roles', () => {
    const { warnings } = getAllRoles(resolveCustomRoles([HARDWARE_LEAD]));
    expect(warnings).toHaveLength(0);
  });
});

// ────────────────────────────────────────────────────────────────────
// getEffectivePermissions
// ────────────────────────────────────────────────────────────────────

describe('getEffectivePermissions', () => {
  it('returns own permissions for a standalone role', () => {
    const { roles } = getAllRoles(resolveCustomRoles([STANDALONE_ROLE]));
    const perms = getEffectivePermissions('observer', roles);
    expect(perms).toEqual(['projects:read', 'tasks:read']);
  });

  it('includes base role permissions via extends chain', () => {
    const { roles } = getAllRoles(resolveCustomRoles([CERT_AUDITOR]));
    const perms = getEffectivePermissions('cert_auditor', roles);

    // Own permissions
    expect(perms).toContain('documents:read:docs/certifications/emc-report.md');
    expect(perms).toContain('kpis:write');

    // Inherited from qa_reviewer
    const qaRole = findBuiltinRole('qa_reviewer')!;
    for (const p of qaRole.permissions) {
      if (p !== 'kpis:write') {
        // kpis:write already in own — dedup should still include it
        expect(perms).toContain(p);
      }
    }
  });

  it('deduplicates permissions across chain', () => {
    const { roles } = getAllRoles(resolveCustomRoles([CERT_AUDITOR]));
    const perms = getEffectivePermissions('cert_auditor', roles);
    const unique = new Set(perms);
    expect(perms.length).toBe(unique.size);
  });

  it('handles two-level extends chain', () => {
    // custom_child extends hardware_lead extends architect
    const childRole: CustomRole = {
      slug: 'custom_child',
      name: 'Custom Child',
      extends: 'hardware_lead',
      additional_permissions: ['messages:write'],
      additional_tools: [],
      constraints: [],
    };
    const { roles } = getAllRoles(
      resolveCustomRoles([HARDWARE_LEAD, childRole])
    );
    const perms = getEffectivePermissions('custom_child', roles);

    // Own
    expect(perms).toContain('messages:write');
    // From hardware_lead
    expect(perms).toContain('tasks:create');
    // From architect (grandparent)
    expect(perms).toContain('decisions:propose');
  });

  it('returns empty for unknown role', () => {
    const { roles } = getAllRoles([]);
    expect(getEffectivePermissions('nonexistent', roles)).toEqual([]);
  });
});

// ────────────────────────────────────────────────────────────────────
// getEffectiveTools
// ────────────────────────────────────────────────────────────────────

describe('getEffectiveTools', () => {
  it('includes own + inherited tools', () => {
    const { roles } = getAllRoles(resolveCustomRoles([HARDWARE_LEAD]));
    const tools = getEffectiveTools('hardware_lead', roles);

    // Own
    expect(tools).toContain('create_task');
    expect(tools).toContain('record_measurement');
    // From architect
    expect(tools).toContain('post_message');
    expect(tools).toContain('propose_decision');
  });

  it('deduplicates tools', () => {
    const { roles } = getAllRoles(resolveCustomRoles([HARDWARE_LEAD]));
    const tools = getEffectiveTools('hardware_lead', roles);
    expect(tools.length).toBe(new Set(tools).size);
  });

  it('returns built-in role tools directly', () => {
    const { roles } = getAllRoles([]);
    const tools = getEffectiveTools('pmo_advisor', roles);
    expect(tools).toContain('post_advice');
    expect(tools).toContain('propose_decision');
  });
});
