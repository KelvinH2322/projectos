/**
 * Tests for InMemoryOAuthStore + token generation helpers.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  InMemoryOAuthStore,
  generateToken,
  generateClientId,
  generateClientSecret,
} from '@/lib/oauth/store';
import type { OAuthClient, AuthorizationCode, AccessToken, RefreshToken } from '@/lib/oauth/types';

function makeClient(overrides?: Partial<OAuthClient>): OAuthClient {
  return {
    clientId: generateClientId(),
    redirectUris: ['https://example.com/callback'],
    grantTypes: ['authorization_code'],
    responseTypes: ['code'],
    tokenEndpointAuthMethod: 'none',
    createdAt: new Date(),
    ...overrides,
  };
}

function makeAuthCode(overrides?: Partial<AuthorizationCode>): AuthorizationCode {
  return {
    code: generateToken(),
    clientId: 'test-client',
    redirectUri: 'https://example.com/callback',
    scope: 'project:abc role:pmo_advisor',
    userId: 'user-1',
    codeChallenge: 'challenge123',
    codeChallengeMethod: 'S256',
    expiresAt: new Date(Date.now() + 600_000),
    used: false,
    ...overrides,
  };
}

function makeAccessToken(overrides?: Partial<AccessToken>): AccessToken {
  return {
    token: generateToken('pos_at_'),
    clientId: 'test-client',
    userId: 'user-1',
    scope: 'project:abc role:pmo_advisor',
    expiresAt: new Date(Date.now() + 3_600_000),
    createdAt: new Date(),
    ...overrides,
  };
}

function makeRefreshToken(overrides?: Partial<RefreshToken>): RefreshToken {
  return {
    token: generateToken('pos_rt_'),
    clientId: 'test-client',
    userId: 'user-1',
    scope: 'project:abc role:pmo_advisor',
    expiresAt: new Date(Date.now() + 30 * 86_400_000),
    createdAt: new Date(),
    ...overrides,
  };
}

describe('Token generation helpers', () => {
  it('generateToken produces unique tokens', () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(40);
  });

  it('generateToken supports prefix', () => {
    const t = generateToken('pos_at_');
    expect(t.startsWith('pos_at_')).toBe(true);
  });

  it('generateClientId is URL-safe', () => {
    const id = generateClientId();
    expect(id.startsWith('pos_')).toBe(true);
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('generateClientSecret is sufficiently long', () => {
    const secret = generateClientSecret();
    expect(secret.startsWith('pos_secret_')).toBe(true);
    expect(secret.length).toBeGreaterThan(30);
  });
});

describe('InMemoryOAuthStore', () => {
  let store: InMemoryOAuthStore;

  beforeEach(() => {
    store = new InMemoryOAuthStore();
  });

  // ── Clients ─────────────────────────────────────────────────────

  describe('clients', () => {
    it('creates and retrieves a client', async () => {
      const client = makeClient({ clientId: 'c1' });
      await store.createClient(client);
      const found = await store.getClient('c1');
      expect(found?.clientId).toBe('c1');
    });

    it('returns null for unknown client', async () => {
      expect(await store.getClient('unknown')).toBeNull();
    });

    it('deletes a client', async () => {
      const client = makeClient({ clientId: 'c2' });
      await store.createClient(client);
      expect(await store.deleteClient('c2')).toBe(true);
      expect(await store.getClient('c2')).toBeNull();
    });
  });

  // ── Authorization Codes ─────────────────────────────────────────

  describe('authorization codes', () => {
    it('saves and retrieves a code', async () => {
      const code = makeAuthCode({ code: 'code1' });
      await store.saveAuthorizationCode(code);
      const found = await store.getAuthorizationCode('code1');
      expect(found?.code).toBe('code1');
      expect(found?.used).toBe(false);
    });

    it('returns null for expired code', async () => {
      const code = makeAuthCode({
        code: 'expired',
        expiresAt: new Date(Date.now() - 1000),
      });
      await store.saveAuthorizationCode(code);
      expect(await store.getAuthorizationCode('expired')).toBeNull();
    });

    it('marks code as used', async () => {
      const code = makeAuthCode({ code: 'use-me' });
      await store.saveAuthorizationCode(code);
      await store.markAuthorizationCodeUsed('use-me');
      const found = await store.getAuthorizationCode('use-me');
      expect(found?.used).toBe(true);
    });
  });

  // ── Access Tokens ───────────────────────────────────────────────

  describe('access tokens', () => {
    it('saves and retrieves a token', async () => {
      const at = makeAccessToken({ token: 'at1' });
      await store.saveAccessToken(at);
      const found = await store.getAccessToken('at1');
      expect(found?.token).toBe('at1');
    });

    it('returns null for expired token', async () => {
      const at = makeAccessToken({
        token: 'at-expired',
        expiresAt: new Date(Date.now() - 1000),
      });
      await store.saveAccessToken(at);
      expect(await store.getAccessToken('at-expired')).toBeNull();
    });

    it('returns null for revoked token', async () => {
      const at = makeAccessToken({ token: 'at-revoke' });
      await store.saveAccessToken(at);
      await store.revokeAccessToken('at-revoke');
      expect(await store.getAccessToken('at-revoke')).toBeNull();
    });

    it('revokes all tokens for a client', async () => {
      await store.saveAccessToken(makeAccessToken({ token: 'at-a', clientId: 'c1' }));
      await store.saveAccessToken(makeAccessToken({ token: 'at-b', clientId: 'c1' }));
      await store.saveAccessToken(makeAccessToken({ token: 'at-c', clientId: 'c2' }));

      const count = await store.revokeAllTokensForClient('c1');
      expect(count).toBe(2);
      expect(await store.getAccessToken('at-a')).toBeNull();
      expect(await store.getAccessToken('at-b')).toBeNull();
      expect(await store.getAccessToken('at-c')).not.toBeNull();
    });
  });

  // ── Refresh Tokens ──────────────────────────────────────────────

  describe('refresh tokens', () => {
    it('saves and retrieves a token', async () => {
      const rt = makeRefreshToken({ token: 'rt1' });
      await store.saveRefreshToken(rt);
      const found = await store.getRefreshToken('rt1');
      expect(found?.token).toBe('rt1');
    });

    it('returns null for revoked refresh token', async () => {
      const rt = makeRefreshToken({ token: 'rt-revoke' });
      await store.saveRefreshToken(rt);
      await store.revokeRefreshToken('rt-revoke');
      expect(await store.getRefreshToken('rt-revoke')).toBeNull();
    });
  });

  // ── Counts ──────────────────────────────────────────────────────

  describe('_counts', () => {
    it('tracks all collections', async () => {
      await store.createClient(makeClient());
      await store.saveAuthorizationCode(makeAuthCode());
      await store.saveAccessToken(makeAccessToken());
      await store.saveRefreshToken(makeRefreshToken());

      expect(store._counts).toEqual({
        clients: 1,
        authCodes: 1,
        accessTokens: 1,
        refreshTokens: 1,
      });
    });
  });
});
