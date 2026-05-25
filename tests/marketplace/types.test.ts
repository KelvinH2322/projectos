/**
 * Tests for marketplace types — Zod schema validation + constants.
 */

import { describe, it, expect } from 'vitest';
import {
  ROLE_CATEGORIES,
  RoleTemplateCreateSchema,
} from '@/lib/marketplace/types';

describe('ROLE_CATEGORIES', () => {
  it('contains 10 categories', () => {
    expect(ROLE_CATEGORIES).toHaveLength(10);
  });

  it('includes expected categories', () => {
    const cats = [...ROLE_CATEGORIES];
    expect(cats).toContain('governance');
    expect(cats).toContain('engineering');
    expect(cats).toContain('security');
    expect(cats).toContain('finance');
    expect(cats).toContain('devops');
    expect(cats).toContain('compliance');
  });
});

describe('RoleTemplateCreateSchema', () => {
  const VALID = {
    slug: 'my-custom-role',
    name: 'My Custom Role',
    summary: 'Short description of what this role does.',
    description: 'Longer description with details about behavior.',
    category: 'engineering' as const,
    tags: ['custom', 'example'],
    author: 'Test Author',
    version: '1.0.0',
    icon: '🤖',
    permissions: ['projects:read'],
    allowedTools: ['post_message'],
    allowedResources: [],
  };

  it('accepts valid input', () => {
    const result = RoleTemplateCreateSchema.safeParse(VALID);
    expect(result.success).toBe(true);
  });

  it('rejects non-kebab-case slug', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, slug: 'MyRole' }).success
    ).toBe(false);
  });

  it('rejects slug with underscores', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, slug: 'my_role' }).success
    ).toBe(false);
  });

  it('accepts valid kebab-case slugs', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, slug: 'hardware-safety-reviewer' }).success
    ).toBe(true);
  });

  it('rejects invalid version format', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, version: 'v1.0' }).success
    ).toBe(false);
  });

  it('accepts valid semver', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, version: '2.3.4' }).success
    ).toBe(true);
  });

  it('rejects unknown category', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, category: 'unknown' }).success
    ).toBe(false);
  });

  it('rejects empty permissions', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, permissions: [] }).success
    ).toBe(false);
  });

  it('rejects empty allowedTools', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, allowedTools: [] }).success
    ).toBe(false);
  });

  it('rejects too-short summary', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({ ...VALID, summary: 'Short' }).success
    ).toBe(false);
  });

  it('accepts optional fields omitted', () => {
    const { extendsRole, promptTemplate, ...minimal } = { ...VALID, extendsRole: undefined, promptTemplate: undefined };
    const result = RoleTemplateCreateSchema.safeParse(minimal);
    expect(result.success).toBe(true);
  });

  it('accepts with extendsRole', () => {
    const result = RoleTemplateCreateSchema.safeParse({
      ...VALID,
      extendsRole: 'qa_reviewer',
    });
    expect(result.success).toBe(true);
  });

  it('rejects too many tags', () => {
    expect(
      RoleTemplateCreateSchema.safeParse({
        ...VALID,
        tags: Array(11).fill('tag'),
      }).success
    ).toBe(false);
  });
});
