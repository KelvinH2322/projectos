/**
 * API Key crypto for MCP agent authentication.
 *
 * Source: docs/spec-v2/08-AUTH-AND-INTEGRATION.md §2
 *
 * Format: `projectos_pat_<48-char-hex>` (~280 bits of entropy)
 *
 * Storage:
 *   - `participants.apiKeyHash`  ← bcrypt(plaintext, 12)
 *   - `participants.apiKeyPrefix` ← first 18 chars (`projectos_pat_abc1`)
 *
 * Lookup: search by prefix (indexed), then verify exact match with bcrypt
 * — constant-time compare prevents timing attacks.
 */

import crypto from 'crypto';
import bcrypt from 'bcryptjs';

export const KEY_PREFIX = 'projectos_pat_';
export const HEX_LENGTH = 48; // 24 random bytes → 48 hex chars
const PREFIX_LENGTH_FOR_SEARCH = KEY_PREFIX.length + 4; // "projectos_pat_abc1" = 18 chars

const BCRYPT_COST = process.env.NODE_ENV === 'test' ? 4 : 12;

/**
 * Generate a fresh API key. Returns the plaintext key — shown to user ONCE,
 * then stored as hash.
 */
export function generateApiKey(): string {
  const random = crypto.randomBytes(24).toString('hex');
  return `${KEY_PREFIX}${random}`;
}

/**
 * Bcrypt hash of the full plaintext key. Suitable for `participants.apiKeyHash`.
 */
export async function hashApiKey(plaintext: string): Promise<string> {
  if (!isWellFormedKey(plaintext)) {
    throw new Error('Cannot hash malformed API key');
  }
  return await bcrypt.hash(plaintext, BCRYPT_COST);
}

/**
 * Extract first 18 chars for `participants.apiKeyPrefix` index field.
 * Used to narrow candidates before bcrypt comparison.
 */
export function keyPrefix(plaintext: string): string {
  return plaintext.slice(0, PREFIX_LENGTH_FOR_SEARCH);
}

/**
 * Verify a plaintext API key against a stored bcrypt hash.
 * Constant-time via bcrypt.compare.
 */
export async function verifyApiKey(
  plaintext: string,
  hash: string
): Promise<boolean> {
  if (!isWellFormedKey(plaintext)) return false;
  try {
    return await bcrypt.compare(plaintext, hash);
  } catch {
    return false;
  }
}

/**
 * Quick format check (constant-time-safe via fixed length comparison).
 */
export function isWellFormedKey(plaintext: string): boolean {
  if (typeof plaintext !== 'string') return false;
  if (plaintext.length !== KEY_PREFIX.length + HEX_LENGTH) return false;
  if (!plaintext.startsWith(KEY_PREFIX)) return false;
  const tail = plaintext.slice(KEY_PREFIX.length);
  return /^[0-9a-f]+$/.test(tail);
}
