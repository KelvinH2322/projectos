/**
 * MCP Authentication Middleware.
 *
 * Resolves a Bearer token from an incoming request to a participant identity.
 * Supports two auth methods:
 *   1. API key: `Bearer projectos_pat_...` → lookup by prefix, verify bcrypt
 *   2. OAuth access token: `Bearer pos_at_...` → lookup in OAuth store
 *
 * Returns a resolved identity with participant info + role slugs, or null.
 */

import { isWellFormedKey, keyPrefix, verifyApiKey } from '@/lib/auth/apikey';
import { getOAuthStore } from '@/lib/oauth/provider';
import { parseScope } from '@/lib/oauth/types';

export interface McpIdentity {
  /** Participant or user ID */
  id: string;
  /** Display name */
  displayName: string;
  /** Actor type */
  type: 'human' | 'agent';
  /** Role slugs this identity has */
  roleSlugs: string[];
  /** Project IDs this identity has access to (from OAuth scope) */
  projectIds: string[];
  /** Auth method used */
  authMethod: 'api_key' | 'oauth';
}

/**
 * Extract Bearer token from Authorization header.
 */
export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

/**
 * Resolve a Bearer token to an MCP identity.
 *
 * Tries API key first (if format matches), then OAuth access token.
 * Returns null if token is invalid, expired, or revoked.
 */
export async function resolveIdentity(token: string): Promise<McpIdentity | null> {
  // ── Try API key (projectos_pat_...) ──────────────────────────
  if (isWellFormedKey(token)) {
    return resolveApiKeyIdentity(token);
  }

  // ── Try OAuth access token (pos_at_...) ──────────────────────
  if (token.startsWith('pos_at_')) {
    return resolveOAuthIdentity(token);
  }

  return null;
}

/**
 * Resolve an API key to a participant identity.
 *
 * In production, this queries the participants table by apiKeyPrefix,
 * then verifies with bcrypt. For InMemory mode, we return a demo identity
 * based on the key prefix to keep things working without a DB.
 */
async function resolveApiKeyIdentity(apiKey: string): Promise<McpIdentity | null> {
  const prefix = keyPrefix(apiKey);

  // InMemory/demo mode: check against known demo prefixes from settings seed
  // In production, this would query: db.query.participants.findMany({ where: eq(apiKeyPrefix, prefix) })
  // Then bcrypt.compare each candidate
  const demoAgents: Record<string, { id: string; name: string; roles: string[] }> = {
    'projectos_pat_dem': {
      id: 'demo-pmo-agent',
      name: 'PMO Advisor (Demo)',
      roles: ['pmo_advisor'],
    },
  };

  // Check demo agents
  for (const [knownPrefix, agent] of Object.entries(demoAgents)) {
    if (prefix.startsWith(knownPrefix)) {
      // In demo mode we skip bcrypt verification for known prefixes
      return {
        id: agent.id,
        displayName: agent.name,
        type: 'agent',
        roleSlugs: agent.roles,
        projectIds: [], // API key agents have access via participant membership, not scope
        authMethod: 'api_key',
      };
    }
  }

  // TODO(production): Query DB for real participant by prefix + bcrypt verify
  return null;
}

/**
 * Resolve an OAuth access token to an identity.
 */
async function resolveOAuthIdentity(token: string): Promise<McpIdentity | null> {
  const store = getOAuthStore();
  const accessToken = await store.getAccessToken(token);
  if (!accessToken) return null;

  const scope = parseScope(accessToken.scope);

  return {
    id: accessToken.userId,
    displayName: `OAuth User ${accessToken.userId.slice(0, 8)}`,
    type: 'human', // OAuth tokens are issued to humans who consent
    roleSlugs: scope.roleSlugs,
    projectIds: scope.projectIds,
    authMethod: 'oauth',
  };
}

/**
 * Authenticate an MCP request. Extracts Bearer token, resolves to identity.
 * Returns null if authentication fails.
 */
export async function authenticateMcpRequest(request: Request): Promise<McpIdentity | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  return resolveIdentity(token);
}
