import { describe, it, expect } from 'vitest';
import {
  hasPermission,
  canInvokeTool,
  findBuiltinRole,
  BUILTIN_ROLES,
  AGENT_HARD_DENY,
  type RoleDefinition,
} from '@/lib/auth/roles';

describe('Built-in roles registry', () => {
  it('has exactly 6 built-in roles', () => {
    expect(BUILTIN_ROLES).toHaveLength(6);
  });

  it.each([
    'pmo_advisor',
    'qa_reviewer',
    'architect',
    'code_reviewer',
    'scrum_master',
    'doc_curator',
  ])('has built-in role: %s', (slug) => {
    expect(findBuiltinRole(slug)).toBeDefined();
    expect(findBuiltinRole(slug)?.isBuiltin).toBe(true);
  });
});

describe('hasPermission — basic', () => {
  it('denies with no roles', () => {
    const r = hasPermission('human', [], 'tasks:read');
    expect(r.granted).toBe(false);
    expect(r.reason).toBe('no_roles');
  });

  it('grants explicit permission from role', () => {
    const r = hasPermission('agent', ['pmo_advisor'], 'tasks:read');
    expect(r.granted).toBe(true);
    expect(r.matchedRole).toBe('pmo_advisor');
  });

  it('denies permission not granted by role', () => {
    const r = hasPermission('agent', ['pmo_advisor'], 'documents:write');
    expect(r.granted).toBe(false);
    expect(r.reason).toBe('permission_not_granted');
  });

  it('admin role grants anything (except hard-deny for agents)', () => {
    const r = hasPermission('human', ['admin'], 'tasks:write');
    expect(r.granted).toBe(true);
  });
});

describe('hasPermission — HARD-DENY for agents', () => {
  it.each(AGENT_HARD_DENY)('agent cannot %s even with admin', (perm) => {
    const r = hasPermission('agent', ['admin'], perm);
    expect(r.granted).toBe(false);
    expect(r.reason).toBe('agent_hard_deny');
  });

  it('human admin CAN do hard-deny ops (humans are not restricted)', () => {
    expect(hasPermission('human', ['admin'], 'decisions:approve').granted).toBe(
      true
    );
    expect(hasPermission('human', ['admin'], 'manifest:write').granted).toBe(
      true
    );
  });

  it('agent qa_reviewer cannot grant decisions:approve', () => {
    const r = hasPermission('agent', ['qa_reviewer'], 'decisions:approve');
    expect(r.granted).toBe(false);
  });
});

describe('hasPermission — multi-role (UNION)', () => {
  it('grants permission if at least one role provides it', () => {
    // qa_reviewer has decisions:vote, pmo_advisor does not.
    const r = hasPermission('agent', ['pmo_advisor', 'qa_reviewer'], 'decisions:vote');
    expect(r.granted).toBe(true);
    expect(r.matchedRole).toBe('qa_reviewer');
  });

  it('denies if NO role provides it', () => {
    const r = hasPermission('agent', ['pmo_advisor', 'code_reviewer'], 'documents:write');
    expect(r.granted).toBe(false);
  });
});

describe('hasPermission — custom roles', () => {
  it('finds permission in custom role', () => {
    const custom: RoleDefinition = {
      slug: 'hw_safety',
      name: 'HW Safety',
      description: '',
      isBuiltin: false,
      permissions: ['documents:propose'],
      allowedTools: [],
      allowedResources: [],
    };
    const r = hasPermission('agent', ['hw_safety'], 'documents:propose', [custom]);
    expect(r.granted).toBe(true);
  });

  it('follows extends chain', () => {
    const custom: RoleDefinition = {
      slug: 'hw_safety',
      name: 'HW Safety',
      description: '',
      isBuiltin: false,
      extendsRole: 'qa_reviewer',
      permissions: ['documents:propose'],
      allowedTools: [],
      allowedResources: [],
    };
    // Inherits decisions:vote from qa_reviewer
    expect(
      hasPermission('agent', ['hw_safety'], 'decisions:vote', [custom]).granted
    ).toBe(true);
    // Own permission
    expect(
      hasPermission('agent', ['hw_safety'], 'documents:propose', [custom]).granted
    ).toBe(true);
  });

  it('unknown role is silently skipped (returns denied if no other role grants)', () => {
    const r = hasPermission('agent', ['nonexistent_role'], 'tasks:read');
    expect(r.granted).toBe(false);
  });
});

describe('hasPermission — pattern matching', () => {
  function withCustom(perm: string): RoleDefinition[] {
    return [
      {
        slug: 'test_role',
        name: 'Test',
        description: '',
        isBuiltin: false,
        permissions: [perm],
        allowedTools: [],
        allowedResources: [],
      },
    ];
  }

  it('exact match works', () => {
    expect(
      hasPermission('agent', ['test_role'], 'tasks:read', withCustom('tasks:read'))
        .granted
    ).toBe(true);
  });

  it('action wildcard ":*" matches', () => {
    expect(
      hasPermission('agent', ['test_role'], 'tasks:read', withCustom('tasks:*'))
        .granted
    ).toBe(true);
    expect(
      hasPermission('agent', ['test_role'], 'tasks:write', withCustom('tasks:*'))
        .granted
    ).toBe(true);
  });

  it('pattern suffix "::**" matches sub-paths', () => {
    const roles = withCustom('documents:read:docs/**');
    expect(
      hasPermission('agent', ['test_role'], 'documents:read:docs/foo.md', roles)
        .granted
    ).toBe(true);
    expect(
      hasPermission('agent', ['test_role'], 'documents:read:src/foo.md', roles)
        .granted
    ).toBe(false);
  });
});

describe('canInvokeTool', () => {
  it('grants tool listed in role allowedTools', () => {
    const r = canInvokeTool('agent', ['pmo_advisor'], 'post_advice');
    expect(r.granted).toBe(true);
  });

  it('denies tool not in role allowedTools', () => {
    const r = canInvokeTool('agent', ['pmo_advisor'], 'propose_document_edit');
    expect(r.granted).toBe(false);
  });

  it('grants when one of multiple roles allows', () => {
    const r = canInvokeTool('agent', ['code_reviewer', 'architect'], 'propose_document_edit');
    expect(r.granted).toBe(true);
    expect(r.matchedRole).toBe('architect');
  });

  it('admin grants all tools', () => {
    expect(canInvokeTool('human', ['admin'], 'create_task').granted).toBe(true);
    expect(canInvokeTool('human', ['admin'], 'anything').granted).toBe(true);
  });

  it('denies with no roles', () => {
    const r = canInvokeTool('agent', [], 'post_message');
    expect(r.granted).toBe(false);
    expect(r.reason).toBe('no_roles');
  });
});
