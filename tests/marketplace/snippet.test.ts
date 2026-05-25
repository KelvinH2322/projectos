/**
 * Tests for YAML install snippet generation.
 */

import { describe, it, expect } from 'vitest';
import { generateInstallSnippet } from '@/lib/marketplace/snippet';
import type { RoleTemplate } from '@/lib/marketplace/types';

function makeTemplate(overrides: Partial<RoleTemplate> = {}): RoleTemplate {
  return {
    slug: 'test-role',
    name: 'Test Role',
    summary: 'A test role for snippets.',
    description: 'Full description.',
    category: 'general',
    tags: ['test'],
    author: 'Test',
    version: '1.0.0',
    icon: '🧪',
    permissions: ['projects:read', 'tasks:read'],
    allowedTools: ['post_message', 'reply_in_thread'],
    allowedResources: ['projectos://projects/{id}/state'],
    installCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    official: false,
    ...overrides,
  };
}

describe('generateInstallSnippet', () => {
  it('generates valid YAML-like snippet', () => {
    const snippet = generateInstallSnippet(makeTemplate());

    expect(snippet).toContain('slug: "test-role"');
    expect(snippet).toContain('name: "Test Role"');
    expect(snippet).toContain('permissions:');
    expect(snippet).toContain('"projects:read"');
    expect(snippet).toContain('allowed_tools:');
    expect(snippet).toContain('"post_message"');
    expect(snippet).toContain('allowed_resources:');
  });

  it('includes extends field when present', () => {
    const snippet = generateInstallSnippet(
      makeTemplate({ extendsRole: 'qa_reviewer' })
    );
    expect(snippet).toContain('extends: "qa_reviewer"');
  });

  it('omits extends field when absent', () => {
    const snippet = generateInstallSnippet(makeTemplate());
    expect(snippet).not.toContain('extends:');
  });

  it('includes prompt template when present', () => {
    const snippet = generateInstallSnippet(
      makeTemplate({ promptTemplate: 'You are a test agent.' })
    );
    expect(snippet).toContain('prompt: |');
    expect(snippet).toContain('You are a test agent.');
  });

  it('omits prompt section when absent', () => {
    const snippet = generateInstallSnippet(makeTemplate());
    expect(snippet).not.toContain('prompt:');
  });

  it('handles empty allowedResources', () => {
    const snippet = generateInstallSnippet(
      makeTemplate({ allowedResources: [] })
    );
    expect(snippet).not.toContain('allowed_resources:');
  });

  it('includes all permissions', () => {
    const template = makeTemplate({
      permissions: ['a:b', 'c:d', 'e:f'],
    });
    const snippet = generateInstallSnippet(template);
    expect(snippet).toContain('"a:b"');
    expect(snippet).toContain('"c:d"');
    expect(snippet).toContain('"e:f"');
  });

  it('starts with comment header', () => {
    const snippet = generateInstallSnippet(makeTemplate());
    expect(snippet.startsWith('# Add to your manifest.yaml')).toBe(true);
  });
});
