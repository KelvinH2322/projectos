/**
 * Security Headers — Tuần 16
 *
 * Comprehensive HTTP security headers for all responses.
 * Applied via middleware (pages) and next.config.ts (static assets).
 *
 * References:
 *   - OWASP Secure Headers: https://owasp.org/www-project-secure-headers/
 *   - MDN CSP: https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP
 *   - Helmet.js patterns
 */

// ── CSP Directives ──────────────────────────────────────────────

const CSP_DIRECTIVES: Record<string, string[]> = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'unsafe-inline'"], // Next.js requires unsafe-inline for dev; strict-dynamic for prod
  'style-src': ["'self'", "'unsafe-inline'"], // Tailwind injects inline styles
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'media-src': ["'self'"],
  'object-src': ["'none'"],
  'frame-src': ["'none'"],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'upgrade-insecure-requests': [],
};

/**
 * Build a CSP header string from directives.
 * Supports optional nonce for strict script-src.
 */
export function buildCsp(options?: { nonce?: string; isDev?: boolean }): string {
  const directives = { ...CSP_DIRECTIVES };

  // In dev mode, allow eval for Next.js HMR + React DevTools
  if (options?.isDev) {
    directives['script-src'] = ["'self'", "'unsafe-inline'", "'unsafe-eval'"];
    // Allow webpack-dev-server WebSocket
    directives['connect-src'] = ["'self'", 'ws:', 'wss:'];
    // Remove upgrade-insecure-requests in dev (http://localhost)
    delete directives['upgrade-insecure-requests'];
  }

  // If nonce provided, use it for script-src (stricter than unsafe-inline)
  if (options?.nonce && !options?.isDev) {
    directives['script-src'] = ["'self'", `'nonce-${options.nonce}'`, "'strict-dynamic'"];
  }

  return Object.entries(directives)
    .map(([key, values]) => {
      if (values.length === 0) return key;
      return `${key} ${values.join(' ')}`;
    })
    .join('; ');
}

// ── All Security Headers ────────────────────────────────────────

export interface SecurityHeadersOptions {
  /** CSP nonce for script-src */
  nonce?: string;
  /** Development mode (relaxes CSP for HMR) */
  isDev?: boolean;
  /** Include HSTS (only for HTTPS in production) */
  includeHsts?: boolean;
}

/**
 * Returns all security headers as a plain object.
 * Apply to Response or NextResponse.
 */
export function getSecurityHeaders(options: SecurityHeadersOptions = {}): Record<string, string> {
  const headers: Record<string, string> = {
    // ── XSS / Content sniffing ────────────────────────────────
    'X-Content-Type-Options': 'nosniff',
    'X-XSS-Protection': '0', // Disable legacy XSS filter (CSP is better)

    // ── Clickjacking ──────────────────────────────────────────
    'X-Frame-Options': 'DENY',

    // ── Referrer ──────────────────────────────────────────────
    'Referrer-Policy': 'strict-origin-when-cross-origin',

    // ── Content Security Policy ───────────────────────────────
    'Content-Security-Policy': buildCsp(options),

    // ── Permissions Policy (disable unused browser features) ──
    'Permissions-Policy': [
      'camera=()',
      'microphone=()',
      'geolocation=()',
      'payment=()',
      'usb=()',
      'magnetometer=()',
      'gyroscope=()',
      'accelerometer=()',
    ].join(', '),

    // ── Cross-Origin Isolation ────────────────────────────────
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',

    // ── DNS Prefetch Control ──────────────────────────────────
    'X-DNS-Prefetch-Control': 'off',

    // ── Download Options (IE legacy, still useful) ────────────
    'X-Download-Options': 'noopen',

    // ── Permitted Cross-Domain Policies ───────────────────────
    'X-Permitted-Cross-Domain-Policies': 'none',
  };

  // HSTS — only for production HTTPS
  if (options.includeHsts) {
    headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
  }

  return headers;
}

/**
 * Apply security headers to a NextResponse.
 */
export function applySecurityHeaders(
  response: { headers: { set(name: string, value: string): void } },
  options: SecurityHeadersOptions = {}
): void {
  const headers = getSecurityHeaders(options);
  for (const [name, value] of Object.entries(headers)) {
    response.headers.set(name, value);
  }
}
