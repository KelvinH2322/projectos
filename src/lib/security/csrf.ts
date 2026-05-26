/**
 * CSRF Protection — Tuần 16
 *
 * Two layers:
 *   1. Origin/Referer validation (stateless, applied in middleware)
 *   2. Double-submit cookie (for server actions / forms)
 *
 * API routes using Bearer auth are exempt — token-based auth is
 * not vulnerable to CSRF because the browser doesn't auto-attach
 * Bearer tokens like it does cookies.
 *
 * References:
 *   - OWASP CSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
 */

// NOTE: No Node.js `crypto` import — this module runs in Edge Runtime (middleware).
// Uses Web Crypto API (globalThis.crypto) which is available in Edge.

// ── Origin Validation (Middleware Layer) ─────────────────────────

interface OriginCheckResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validate that a state-changing request's Origin or Referer
 * matches the expected host. Prevents CSRF from external sites.
 *
 * @param request - Incoming request with headers
 * @returns validation result
 */
export function validateOrigin(
  request: { headers: { get(name: string): string | null }; url?: string; nextUrl?: { origin: string } }
): OriginCheckResult {
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');

  // At least one must be present for state-changing requests
  if (!origin && !referer) {
    // Allow requests with no origin/referer only if they come from
    // non-browser clients (e.g., curl, Postman). Browsers always send
    // Origin on POST requests to cross-origin or same-origin.
    // However, some same-origin navigations may not send Origin.
    // Be permissive here — the real protection for API routes is Bearer auth.
    return { valid: true, reason: 'no_origin_header' };
  }

  // Determine expected host
  let expectedOrigin: string;
  if (request.nextUrl) {
    expectedOrigin = request.nextUrl.origin;
  } else if (request.url) {
    try {
      expectedOrigin = new URL(request.url).origin;
    } catch {
      return { valid: false, reason: 'invalid_request_url' };
    }
  } else {
    return { valid: false, reason: 'cannot_determine_host' };
  }

  // Check Origin header first (most reliable)
  if (origin) {
    if (origin === expectedOrigin) {
      return { valid: true };
    }
    return { valid: false, reason: `origin_mismatch: ${origin} !== ${expectedOrigin}` };
  }

  // Fall back to Referer
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (refererOrigin === expectedOrigin) {
        return { valid: true };
      }
      return { valid: false, reason: `referer_mismatch: ${refererOrigin} !== ${expectedOrigin}` };
    } catch {
      return { valid: false, reason: 'invalid_referer' };
    }
  }

  return { valid: true };
}

// ── CSRF Token (Double-Submit Cookie) ───────────────────────────

const CSRF_TOKEN_LENGTH = 32;
const CSRF_COOKIE_NAME = '__projectos_csrf';
const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * Generate a cryptographically random CSRF token.
 * Uses Web Crypto API (Edge-compatible).
 */
export function generateCsrfToken(): string {
  const bytes = new Uint8Array(CSRF_TOKEN_LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Get the CSRF cookie name (for setting/reading).
 */
export function getCsrfCookieName(): string {
  return CSRF_COOKIE_NAME;
}

/**
 * Get the CSRF header name (for client-side submission).
 */
export function getCsrfHeaderName(): string {
  return CSRF_HEADER_NAME;
}

/**
 * Validate a CSRF token from the request header against the cookie value.
 * Uses constant-time comparison to prevent timing attacks.
 * Edge-compatible (no Node.js Buffer dependency).
 */
export function validateCsrfToken(
  cookieValue: string | undefined,
  headerValue: string | undefined
): boolean {
  if (!cookieValue || !headerValue) return false;
  if (cookieValue.length !== headerValue.length) return false;

  // Constant-time comparison using XOR
  let mismatch = 0;
  for (let i = 0; i < cookieValue.length; i++) {
    mismatch |= cookieValue.charCodeAt(i) ^ headerValue.charCodeAt(i);
  }
  return mismatch === 0;
}

// ── Exports for middleware integration ───────────────────────────

export type { OriginCheckResult };
