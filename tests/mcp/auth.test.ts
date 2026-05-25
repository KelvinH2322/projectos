/**
 * Tests for MCP auth middleware — token extraction + identity resolution.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  extractBearerToken,
  resolveIdentity,
  authenticateMcpRequest,
} from '@/lib/mcp/auth';
import { InMemoryOAuthStore, generateToken } from '@/lib/oauth/store';
import type { AccessToken } from '@/lib/oauth/types';

// Mock the OAuth store for testing
// We need to seed it with test tokens
function makeRequest(headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/mcp', {
    method: 'POST',
    headers,
  });
}

describe('extractBearerToken', () => {
  it('extracts token from valid Authorization header', () => {
    const req = makeRequest({ Authorization: 'Bearer my-token-123' });
    expect(extractBearerToken(req)).toBe('my-token-123');
  });

  it('returns null when no Authorization header', () => {
    const req = makeRequest();
    expect(extractBearerToken(req)).toBeNull();
  });

  it('returns null for non-Bearer auth', () => {
    const req = makeRequest({ Authorization: 'Basic dXNlcjpwYXNz' });
    expect(extractBearerToken(req)).toBeNull();
  });

  it('trims whitespace from token', () => {
    const req = makeRequest({ Authorization: 'Bearer  my-token  ' });
    expect(extractBearerToken(req)).toBe('my-token');
  });
});

describe('resolveIdentity', () => {
  it('returns null for empty token', async () => {
    expect(await resolveIdentity('')).toBeNull();
  });

  it('returns null for random garbage token', async () => {
    expect(await resolveIdentity('garbage_random_string')).toBeNull();
  });

  it('resolves OAuth access token (pos_at_ prefix)', async () => {
    // Seed the OAuth store with a test token
    const { getOAuthStore } = await import('@/lib/oauth/provider');
    const store = getOAuthStore();

    const token = generateToken('pos_at_');
    const accessToken: AccessToken = {
      token,
      clientId: 'test-client',
      userId: 'user-abc',
      scope: 'project:proj1 role:pmo_advisor',
      expiresAt: new Date(Date.now() + 3600_000),
      createdAt: new Date(),
    };
    await store.saveAccessToken(accessToken);

    const identity = await resolveIdentity(token);
    expect(identity).not.toBeNull();
    expect(identity!.id).toBe('user-abc');
    expect(identity!.authMethod).toBe('oauth');
    expect(identity!.roleSlugs).toContain('pmo_advisor');
    expect(identity!.projectIds).toContain('proj1');
  });

  it('returns null for expired OAuth token', async () => {
    const { getOAuthStore } = await import('@/lib/oauth/provider');
    const store = getOAuthStore();

    const token = generateToken('pos_at_');
    await store.saveAccessToken({
      token,
      clientId: 'test-client',
      userId: 'user-expired',
      scope: 'project:x role:y',
      expiresAt: new Date(Date.now() - 1000), // already expired
      createdAt: new Date(),
    });

    expect(await resolveIdentity(token)).toBeNull();
  });

  it('returns null for revoked OAuth token', async () => {
    const { getOAuthStore } = await import('@/lib/oauth/provider');
    const store = getOAuthStore();

    const token = generateToken('pos_at_');
    await store.saveAccessToken({
      token,
      clientId: 'test-client',
      userId: 'user-revoked',
      scope: 'project:x role:y',
      expiresAt: new Date(Date.now() + 3600_000),
      createdAt: new Date(),
      revokedAt: new Date(),
    });

    expect(await resolveIdentity(token)).toBeNull();
  });
});

describe('authenticateMcpRequest', () => {
  it('returns null for request without auth header', async () => {
    const req = makeRequest();
    expect(await authenticateMcpRequest(req)).toBeNull();
  });

  it('returns null for invalid token', async () => {
    const req = makeRequest({ Authorization: 'Bearer invalid_token' });
    expect(await authenticateMcpRequest(req)).toBeNull();
  });

  it('resolves valid OAuth token from request', async () => {
    const { getOAuthStore } = await import('@/lib/oauth/provider');
    const store = getOAuthStore();

    const token = generateToken('pos_at_');
    await store.saveAccessToken({
      token,
      clientId: 'c1',
      userId: 'user-auth-test',
      scope: 'project:p1 role:architect',
      expiresAt: new Date(Date.now() + 3600_000),
      createdAt: new Date(),
    });

    const req = makeRequest({ Authorization: `Bearer ${token}` });
    const identity = await authenticateMcpRequest(req);
    expect(identity).not.toBeNull();
    expect(identity!.id).toBe('user-auth-test');
    expect(identity!.roleSlugs).toContain('architect');
  });
});
