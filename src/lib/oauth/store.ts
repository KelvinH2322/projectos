/**
 * InMemory OAuth store — holds registered clients, authorization codes, tokens.
 *
 * Production will use Drizzle (DB-backed) store. This in-memory version
 * is sufficient for development and testing.
 */

import crypto from 'crypto';
import type {
  OAuthClient,
  AuthorizationCode,
  AccessToken,
  RefreshToken,
} from './types';

export interface OAuthStore {
  // ── Clients (DCR) ───────────────────────────────────────────────
  createClient(client: OAuthClient): Promise<void>;
  getClient(clientId: string): Promise<OAuthClient | null>;
  deleteClient(clientId: string): Promise<boolean>;

  // ── Authorization Codes ─────────────────────────────────────────
  saveAuthorizationCode(code: AuthorizationCode): Promise<void>;
  getAuthorizationCode(code: string): Promise<AuthorizationCode | null>;
  markAuthorizationCodeUsed(code: string): Promise<void>;

  // ── Access Tokens ───────────────────────────────────────────────
  saveAccessToken(token: AccessToken): Promise<void>;
  getAccessToken(token: string): Promise<AccessToken | null>;
  revokeAccessToken(token: string): Promise<void>;
  revokeAllTokensForClient(clientId: string): Promise<number>;

  // ── Refresh Tokens ──────────────────────────────────────────────
  saveRefreshToken(token: RefreshToken): Promise<void>;
  getRefreshToken(token: string): Promise<RefreshToken | null>;
  revokeRefreshToken(token: string): Promise<void>;
}

export class InMemoryOAuthStore implements OAuthStore {
  private clients = new Map<string, OAuthClient>();
  private authCodes = new Map<string, AuthorizationCode>();
  private accessTokens = new Map<string, AccessToken>();
  private refreshTokens = new Map<string, RefreshToken>();

  // ── Clients ─────────────────────────────────────────────────────

  async createClient(client: OAuthClient): Promise<void> {
    this.clients.set(client.clientId, client);
  }

  async getClient(clientId: string): Promise<OAuthClient | null> {
    return this.clients.get(clientId) ?? null;
  }

  async deleteClient(clientId: string): Promise<boolean> {
    return this.clients.delete(clientId);
  }

  // ── Authorization Codes ─────────────────────────────────────────

  async saveAuthorizationCode(code: AuthorizationCode): Promise<void> {
    this.authCodes.set(code.code, code);
  }

  async getAuthorizationCode(code: string): Promise<AuthorizationCode | null> {
    const ac = this.authCodes.get(code);
    if (!ac) return null;
    // Expired codes are treated as not found
    if (ac.expiresAt < new Date()) {
      this.authCodes.delete(code);
      return null;
    }
    return ac;
  }

  async markAuthorizationCodeUsed(code: string): Promise<void> {
    const ac = this.authCodes.get(code);
    if (ac) {
      ac.used = true;
    }
  }

  // ── Access Tokens ───────────────────────────────────────────────

  async saveAccessToken(token: AccessToken): Promise<void> {
    this.accessTokens.set(token.token, token);
  }

  async getAccessToken(token: string): Promise<AccessToken | null> {
    const at = this.accessTokens.get(token);
    if (!at) return null;
    if (at.revokedAt) return null;
    if (at.expiresAt < new Date()) return null;
    return at;
  }

  async revokeAccessToken(token: string): Promise<void> {
    const at = this.accessTokens.get(token);
    if (at) {
      at.revokedAt = new Date();
    }
  }

  async revokeAllTokensForClient(clientId: string): Promise<number> {
    let count = 0;
    const now = new Date();
    for (const [, token] of this.accessTokens) {
      if (token.clientId === clientId && !token.revokedAt) {
        token.revokedAt = now;
        count++;
      }
    }
    for (const [, token] of this.refreshTokens) {
      if (token.clientId === clientId && !token.revokedAt) {
        token.revokedAt = now;
        count++;
      }
    }
    return count;
  }

  // ── Refresh Tokens ──────────────────────────────────────────────

  async saveRefreshToken(token: RefreshToken): Promise<void> {
    this.refreshTokens.set(token.token, token);
  }

  async getRefreshToken(token: string): Promise<RefreshToken | null> {
    const rt = this.refreshTokens.get(token);
    if (!rt) return null;
    if (rt.revokedAt) return null;
    if (rt.expiresAt < new Date()) return null;
    return rt;
  }

  async revokeRefreshToken(token: string): Promise<void> {
    const rt = this.refreshTokens.get(token);
    if (rt) {
      rt.revokedAt = new Date();
    }
  }

  // ── Test helpers ────────────────────────────────────────────────

  /** Visible size counters for testing */
  get _counts() {
    return {
      clients: this.clients.size,
      authCodes: this.authCodes.size,
      accessTokens: this.accessTokens.size,
      refreshTokens: this.refreshTokens.size,
    };
  }
}

// ── Token generation helpers ──────────────────────────────────────

/** Generate a cryptographically random token string */
export function generateToken(prefix = ''): string {
  return `${prefix}${crypto.randomBytes(32).toString('hex')}`;
}

/** Generate a client ID (short, URL-safe) */
export function generateClientId(): string {
  return `pos_${crypto.randomBytes(16).toString('base64url')}`;
}

/** Generate a client secret (longer, for confidential clients) */
export function generateClientSecret(): string {
  return `pos_secret_${crypto.randomBytes(32).toString('base64url')}`;
}
