/**
 * Tests for OAuth type utilities: scope parsing, DCR validation.
 */

import { describe, it, expect } from 'vitest';
import { parseScope, buildScope, DCRRequestSchema } from '@/lib/oauth/types';

describe('Scope parsing', () => {
  describe('parseScope', () => {
    it('parses project and role scopes', () => {
      const result = parseScope('project:abc123 role:pmo_advisor');
      expect(result.projectIds).toEqual(['abc123']);
      expect(result.roleSlugs).toEqual(['pmo_advisor']);
      expect(result.raw).toBe('project:abc123 role:pmo_advisor');
    });

    it('parses multiple projects and roles', () => {
      const result = parseScope('project:a project:b role:qa_reviewer role:architect');
      expect(result.projectIds).toEqual(['a', 'b']);
      expect(result.roleSlugs).toEqual(['qa_reviewer', 'architect']);
    });

    it('handles empty scope', () => {
      const result = parseScope('');
      expect(result.projectIds).toEqual([]);
      expect(result.roleSlugs).toEqual([]);
    });

    it('ignores unknown scope types', () => {
      const result = parseScope('project:abc unknown:foo role:dev');
      expect(result.projectIds).toEqual(['abc']);
      expect(result.roleSlugs).toEqual(['dev']);
    });

    it('handles extra whitespace', () => {
      const result = parseScope('  project:x   role:y  ');
      expect(result.projectIds).toEqual(['x']);
      expect(result.roleSlugs).toEqual(['y']);
    });
  });

  describe('buildScope', () => {
    it('builds scope string from arrays', () => {
      expect(buildScope(['abc'], ['pmo_advisor'])).toBe('project:abc role:pmo_advisor');
    });

    it('handles multiple values', () => {
      expect(buildScope(['a', 'b'], ['qa', 'dev'])).toBe('project:a project:b role:qa role:dev');
    });

    it('handles empty arrays', () => {
      expect(buildScope([], [])).toBe('');
    });

    it('roundtrips with parseScope', () => {
      const original = 'project:abc123 role:pmo_advisor';
      const parsed = parseScope(original);
      const rebuilt = buildScope(parsed.projectIds, parsed.roleSlugs);
      expect(rebuilt).toBe(original);
    });
  });
});

describe('DCRRequestSchema', () => {
  it('validates a minimal request', () => {
    const result = DCRRequestSchema.safeParse({
      redirect_uris: ['https://example.com/callback'],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.grant_types).toEqual(['authorization_code']);
      expect(result.data.response_types).toEqual(['code']);
      expect(result.data.token_endpoint_auth_method).toBe('none');
    }
  });

  it('validates a full request', () => {
    const result = DCRRequestSchema.safeParse({
      client_name: 'My MCP Client',
      redirect_uris: ['https://example.com/callback', 'https://example.com/alt'],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'client_secret_post',
      scope: 'project:abc role:pmo_advisor',
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty redirect_uris', () => {
    const result = DCRRequestSchema.safeParse({
      redirect_uris: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid URL in redirect_uris', () => {
    const result = DCRRequestSchema.safeParse({
      redirect_uris: ['not-a-url'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects unsupported grant type', () => {
    const result = DCRRequestSchema.safeParse({
      redirect_uris: ['https://example.com/callback'],
      grant_types: ['implicit'], // Not supported in OAuth 2.1
    });
    expect(result.success).toBe(false);
  });

  it('rejects unsupported auth method', () => {
    const result = DCRRequestSchema.safeParse({
      redirect_uris: ['https://example.com/callback'],
      token_endpoint_auth_method: 'private_key_jwt',
    });
    expect(result.success).toBe(false);
  });
});
