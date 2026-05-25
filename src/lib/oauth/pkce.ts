/**
 * PKCE (Proof Key for Code Exchange) utilities — RFC 7636.
 *
 * OAuth 2.1 requires PKCE for all clients (public and confidential).
 * Only S256 method is supported (plain is deprecated in OAuth 2.1).
 *
 * Flow:
 *   1. Client generates code_verifier (random 43-128 chars, [A-Za-z0-9-._~])
 *   2. Client computes code_challenge = BASE64URL(SHA256(code_verifier))
 *   3. Client sends code_challenge in /authorize request
 *   4. Client sends code_verifier in /token request
 *   5. Server verifies: BASE64URL(SHA256(code_verifier)) === stored code_challenge
 */

import crypto from 'crypto';

/**
 * Generate a PKCE code verifier (43-128 URL-safe characters).
 * For testing and demo use — real clients generate their own.
 */
export function generateCodeVerifier(length = 64): string {
  const bytes = crypto.randomBytes(length);
  return bytes.toString('base64url').slice(0, length);
}

/**
 * Compute S256 code challenge from a code verifier.
 * code_challenge = BASE64URL(SHA256(ASCII(code_verifier)))
 */
export function computeCodeChallenge(codeVerifier: string): string {
  return crypto
    .createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
}

/**
 * Verify that a code_verifier matches a stored code_challenge (S256 method).
 * Returns true if BASE64URL(SHA256(code_verifier)) === code_challenge.
 */
export function verifyCodeChallenge(
  codeVerifier: string,
  codeChallenge: string
): boolean {
  const computed = computeCodeChallenge(codeVerifier);
  // Constant-time comparison to prevent timing attacks
  if (computed.length !== codeChallenge.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(computed),
    Buffer.from(codeChallenge)
  );
}

/**
 * Validate that a code_verifier has correct format per RFC 7636 §4.1.
 * Must be 43-128 characters from [A-Za-z0-9-._~].
 */
export function isValidCodeVerifier(verifier: string): boolean {
  if (typeof verifier !== 'string') return false;
  if (verifier.length < 43 || verifier.length > 128) return false;
  return /^[A-Za-z0-9\-._~]+$/.test(verifier);
}
