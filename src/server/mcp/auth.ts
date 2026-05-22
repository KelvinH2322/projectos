/**
 * MCP authentication middleware.
 *
 * Extracts `Authorization: Bearer projectos_pat_*` from request,
 * resolves to participant via DB lookup (apiKeyPrefix index → bcrypt verify).
 *
 * For Vòng 1A: skeleton only — actual DB resolution wired in Vòng 1B
 * once we have running Postgres + seeded participants.
 */

import { verifyApiKey, keyPrefix, isWellFormedKey } from '@/lib/auth/apikey';

export interface AuthenticatedParticipant {
  id: string;
  type: 'human' | 'agent';
  workspaceId: string;
  displayName: string;
}

export type AuthResolver = (
  apiKey: string
) => Promise<AuthenticatedParticipant | null>;

export interface AuthError {
  code: 401 | 403;
  message: string;
}

/**
 * Authenticate an MCP request. Returns participant or AuthError.
 */
export async function authenticateMcpRequest(
  authHeader: string | null,
  resolver: AuthResolver
): Promise<AuthenticatedParticipant | AuthError> {
  if (!authHeader) {
    return { code: 401, message: 'Missing Authorization header' };
  }

  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    return {
      code: 401,
      message: 'Authorization must use Bearer scheme',
    };
  }

  const apiKey = match[1];
  if (!isWellFormedKey(apiKey)) {
    return { code: 401, message: 'Malformed API key' };
  }

  const participant = await resolver(apiKey);
  if (!participant) {
    return { code: 401, message: 'Invalid or revoked API key' };
  }

  return participant;
}

/**
 * Build an AuthResolver from a (prefix → candidates) lookup.
 *
 * Production wiring:
 *   1. Take prefix = keyPrefix(apiKey)
 *   2. Query participants WHERE api_key_prefix = prefix AND active = true
 *   3. For each candidate, bcrypt compare; first match wins
 *   4. Update last_seen_at
 */
export function makeDbAuthResolver(
  candidateLookup: (prefix: string) => Promise<
    Array<{
      id: string;
      type: 'human' | 'agent';
      workspaceId: string;
      displayName: string;
      apiKeyHash: string;
    }>
  >,
  touchLastSeen?: (id: string) => Promise<void>
): AuthResolver {
  return async (apiKey: string) => {
    const prefix = keyPrefix(apiKey);
    const candidates = await candidateLookup(prefix);
    for (const c of candidates) {
      const ok = await verifyApiKey(apiKey, c.apiKeyHash);
      if (ok) {
        if (touchLastSeen) {
          await touchLastSeen(c.id).catch(() => {
            /* best effort */
          });
        }
        return {
          id: c.id,
          type: c.type,
          workspaceId: c.workspaceId,
          displayName: c.displayName,
        };
      }
    }
    return null;
  };
}
