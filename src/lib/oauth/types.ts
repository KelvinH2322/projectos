/**
 * OAuth 2.1 types for MCP Dynamic Client Registration.
 *
 * Implements:
 *   - RFC 6749 (OAuth 2.0) — core framework
 *   - RFC 7636 (PKCE) — required for all public clients
 *   - RFC 7591 (DCR) — Dynamic Client Registration
 *   - MCP Auth Spec (2025-06-18) — discovery metadata
 *
 * Scope format:
 *   project:<uuid>  — access to a specific project
 *   role:<slug>     — assume a specific role
 *
 * Example: "project:abc123 role:pmo_advisor"
 */

import { z } from 'zod';

// ── OAuth Client (registered via DCR) ─────────────────────────────

export const OAuthClientSchema = z.object({
  clientId: z.string(),
  clientSecret: z.string().optional(), // confidential clients only
  clientName: z.string().optional(),
  redirectUris: z.array(z.string().url()),
  grantTypes: z.array(z.enum(['authorization_code', 'refresh_token'])),
  responseTypes: z.array(z.enum(['code'])).default(['code']),
  tokenEndpointAuthMethod: z.enum(['client_secret_post', 'client_secret_basic', 'none']).default('none'),
  scope: z.string().optional(), // space-separated allowed scopes
  createdAt: z.date(),
});

export type OAuthClient = z.infer<typeof OAuthClientSchema>;

// ── DCR Request / Response ────────────────────────────────────────

export const DCRRequestSchema = z.object({
  client_name: z.string().optional(),
  redirect_uris: z.array(z.string().url()).min(1),
  grant_types: z.array(z.enum(['authorization_code', 'refresh_token'])).default(['authorization_code']),
  response_types: z.array(z.enum(['code'])).default(['code']),
  token_endpoint_auth_method: z.enum(['client_secret_post', 'client_secret_basic', 'none']).default('none'),
  scope: z.string().optional(),
});

export type DCRRequest = z.infer<typeof DCRRequestSchema>;

export interface DCRResponse {
  client_id: string;
  client_secret?: string;
  client_name?: string;
  redirect_uris: string[];
  grant_types: string[];
  response_types: string[];
  token_endpoint_auth_method: string;
  scope?: string;
  client_id_issued_at: number; // Unix timestamp
}

// ── Authorization Code ────────────────────────────────────────────

export interface AuthorizationCode {
  code: string;
  clientId: string;
  redirectUri: string;
  scope: string;
  userId: string; // human who consented
  codeChallenge: string; // PKCE S256 hash
  codeChallengeMethod: 'S256';
  expiresAt: Date;
  used: boolean;
}

// ── Access Token ──────────────────────────────────────────────────

export interface AccessToken {
  token: string; // opaque or JWT
  clientId: string;
  userId: string;
  scope: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt?: Date;
}

// ── Refresh Token ─────────────────────────────────────────────────

export interface RefreshToken {
  token: string;
  clientId: string;
  userId: string;
  scope: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt?: Date;
}

// ── Scope parsing ─────────────────────────────────────────────────

export interface ParsedScope {
  projectIds: string[];
  roleSlugs: string[];
  raw: string;
}

/**
 * Parse OAuth scope string → structured project + role references.
 * Format: "project:<uuid> role:<slug> ..."
 */
export function parseScope(scope: string): ParsedScope {
  const parts = scope.split(/\s+/).filter(Boolean);
  const projectIds: string[] = [];
  const roleSlugs: string[] = [];

  for (const part of parts) {
    if (part.startsWith('project:')) {
      projectIds.push(part.slice('project:'.length));
    } else if (part.startsWith('role:')) {
      roleSlugs.push(part.slice('role:'.length));
    }
    // Ignore unknown scopes for forward compat
  }

  return { projectIds, roleSlugs, raw: scope };
}

/**
 * Build scope string from project IDs and role slugs.
 */
export function buildScope(projectIds: string[], roleSlugs: string[]): string {
  const parts = [
    ...projectIds.map((id) => `project:${id}`),
    ...roleSlugs.map((slug) => `role:${slug}`),
  ];
  return parts.join(' ');
}

// ── Token Request / Response ──────────────────────────────────────

export const TokenRequestSchema = z.discriminatedUnion('grant_type', [
  // Authorization code exchange
  z.object({
    grant_type: z.literal('authorization_code'),
    code: z.string(),
    redirect_uri: z.string().url(),
    client_id: z.string(),
    code_verifier: z.string(), // PKCE required
  }),
  // Refresh token
  z.object({
    grant_type: z.literal('refresh_token'),
    refresh_token: z.string(),
    client_id: z.string(),
    scope: z.string().optional(),
  }),
]);

export type TokenRequest = z.infer<typeof TokenRequestSchema>;

export interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number; // seconds
  refresh_token?: string;
  scope: string;
}

export interface TokenErrorResponse {
  error: 'invalid_request' | 'invalid_client' | 'invalid_grant' | 'unauthorized_client' | 'unsupported_grant_type' | 'invalid_scope';
  error_description?: string;
}

// ── Authorization Server Metadata (RFC 8414) ──────────────────────

export interface AuthorizationServerMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint: string;
  revocation_endpoint: string;
  scopes_supported: string[];
  response_types_supported: string[];
  grant_types_supported: string[];
  token_endpoint_auth_methods_supported: string[];
  code_challenge_methods_supported: string[];
  service_documentation?: string;
}

// ── Protected Resource Metadata (MCP spec) ────────────────────────

export interface ProtectedResourceMetadata {
  resource: string;
  authorization_servers: string[];
  scopes_supported?: string[];
  bearer_methods_supported: string[];
}
