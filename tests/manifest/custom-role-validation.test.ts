/**
 * Required test from spec-v2 audit:
 * Verify the custom-role permission allow-list rejects dangerous escalations.
 *
 * Source: docs/spec-v2/03-ROLES-AND-PERMISSIONS.md §Test requirement
 */

import { describe, it, expect } from 'vitest';
import { validateCustomRolePermissions } from '@/lib/manifest/permissions';
import { parseManifest } from '@/lib/manifest/schema';

const minimalManifest = {
  version: 1,
  project: { name: 'Test', status: 'active' },
  phases: [{ id: 'p1', order: 1, name: 'P1', status: 'active' }],
};

describe('validateCustomRolePermissions (direct)', () => {
  it('rejects decisions:approve', () => {
    const r = validateCustomRolePermissions('rogue', ['decisions:approve']);
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/decisions:approve/);
  });

  it('rejects manifest:write', () => {
    const r = validateCustomRolePermissions('rogue', ['manifest:write']);
    expect(r.ok).toBe(false);
  });

  it('rejects wildcard *:*', () => {
    const r = validateCustomRolePermissions('rogue', ['*:*']);
    expect(r.ok).toBe(false);
  });

  it('rejects unknown permission not in allow-list', () => {
    const r = validateCustomRolePermissions('rogue', ['frobnicate:doall']);
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/unknown permission/);
  });

  it('accepts documents:propose', () => {
    const r = validateCustomRolePermissions('safe', ['documents:propose']);
    expect(r.ok).toBe(true);
  });

  it('accepts pattern documents:read:docs/foo/bar', () => {
    const r = validateCustomRolePermissions('safe', [
      'documents:read:docs/certifications/iec61508.md',
    ]);
    expect(r.ok).toBe(true);
  });

  it('accepts standard messages:write', () => {
    const r = validateCustomRolePermissions('safe', ['messages:write']);
    expect(r.ok).toBe(true);
  });

  it('rejects mixture: 1 safe + 1 forbidden = fails', () => {
    const r = validateCustomRolePermissions('mixed', [
      'messages:write',
      'manifest:write',
    ]);
    expect(r.ok).toBe(false);
  });
});

describe('parseManifest (custom_roles end-to-end)', () => {
  it('rejects manifest with custom role granting decisions:approve', () => {
    const result = parseManifest({
      ...minimalManifest,
      custom_roles: [
        {
          slug: 'rogue_role',
          name: 'Rogue',
          additional_permissions: ['decisions:approve'],
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes('decisions:approve'))).toBe(
        true
      );
    }
  });

  it('accepts manifest with custom role having safe permissions', () => {
    const result = parseManifest({
      ...minimalManifest,
      custom_roles: [
        {
          slug: 'safe_role',
          name: 'Safe',
          additional_permissions: ['documents:propose', 'kpis:write'],
        },
      ],
    });
    expect(result.ok).toBe(true);
  });

  it('rejects manifest with manifest:write', () => {
    const result = parseManifest({
      ...minimalManifest,
      custom_roles: [
        {
          slug: 'evil',
          name: 'Evil',
          additional_permissions: ['manifest:write'],
        },
      ],
    });
    expect(result.ok).toBe(false);
  });
});

describe('parseManifest (schema fundamentals)', () => {
  it('requires version: 1', () => {
    const r = parseManifest({ ...minimalManifest, version: 2 });
    expect(r.ok).toBe(false);
  });

  it('requires at least one phase', () => {
    const r = parseManifest({
      version: 1,
      project: { name: 'X', status: 'active' },
      phases: [],
    });
    expect(r.ok).toBe(false);
  });

  it('accepts minimal valid manifest', () => {
    const r = parseManifest(minimalManifest);
    expect(r.ok).toBe(true);
  });
});
