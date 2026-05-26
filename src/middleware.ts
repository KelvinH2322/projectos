/**
 * Middleware: protect routes + apply security headers.
 *
 * Security layers (Tuần 16):
 *   1. Auth redirect for protected routes
 *   2. CSRF origin validation for state-changing requests
 *   3. Comprehensive security headers (CSP, HSTS, Permissions-Policy, etc.)
 */

import { auth } from '@/lib/auth/config';
import { NextResponse } from 'next/server';
import { applySecurityHeaders } from '@/lib/security/headers';
import { validateOrigin } from '@/lib/security/csrf';

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const { pathname } = req.nextUrl;

  // ── Public paths ──────────────────────────────────────────────
  const publicPaths = [
    '/login', '/register', '/auth', '/api/auth',
    '/api/health', '/api/metrics', '/api/v1/marketplace',
    '/.well-known', '/marketplace', '/docs', '/demo',
  ];
  const isPublic = publicPaths.some((p) => pathname.startsWith(p)) || pathname === '/';

  // ── Auth redirect ─────────────────────────────────────────────
  if (!isLoggedIn && !isPublic) {
    const callbackUrl = encodeURIComponent(pathname);
    return NextResponse.redirect(
      new URL(`/login?callbackUrl=${callbackUrl}`, req.url)
    );
  }

  // ── CSRF validation for state-changing requests ───────────────
  const method = req.method.toUpperCase();
  const isStateChanging = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const isApiRoute = pathname.startsWith('/api/');

  // API routes using Bearer auth are exempt (no cookies = no CSRF risk).
  // Only validate CSRF for cookie-based (session) requests.
  if (isStateChanging && !isApiRoute) {
    const originCheck = validateOrigin(req);
    if (!originCheck.valid) {
      return NextResponse.json(
        { ok: false, error: { code: -32006, message: 'CSRF validation failed' } },
        { status: 403 }
      );
    }
  }

  // ── Security headers ──────────────────────────────────────────
  const response = NextResponse.next();
  const isDev = process.env.NODE_ENV === 'development';
  const isHttps = req.url.startsWith('https://');

  applySecurityHeaders(response, {
    isDev,
    includeHsts: isHttps && !isDev,
  });

  return response;
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
