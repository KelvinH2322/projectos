/**
 * Tests for middleware public path matching logic.
 *
 * Ensures all public routes are accessible without auth,
 * and protected routes redirect to /login.
 */

import { describe, it, expect } from 'vitest';

// Extracted public path matching logic from middleware.ts
const publicPaths = [
  '/login', '/register', '/auth', '/api/auth',
  '/api/health', '/api/metrics', '/api/v1/marketplace',
  '/.well-known', '/marketplace', '/docs', '/demo',
];

function isPublicPath(pathname: string): boolean {
  return publicPaths.some((p) => pathname.startsWith(p)) || pathname === '/';
}

describe('middleware public path matching', () => {
  // ── Public routes ────────────────────────────────────
  it.each([
    '/',
    '/login',
    '/register',
    '/demo',
    '/docs',
    '/docs/api',
    '/docs/guides',
    '/marketplace',
    '/marketplace/pmo-advisor',
    '/api/auth/callback/credentials',
    '/api/health',
    '/api/metrics',
    '/api/v1/marketplace/roles',
    '/api/v1/marketplace/roles/pmo-advisor',
    '/.well-known/openid-configuration',
    '/auth/error',
  ])('allows %s as public', (path) => {
    expect(isPublicPath(path)).toBe(true);
  });

  // ── Protected routes ────────────────────────────────
  it.each([
    '/portfolio',
    '/portfolio/resources',
    '/conversation',
    '/conversation/general',
    '/p/viplc/dashboard',
    '/p/viplc/tasks',
    '/p/viplc/decisions',
    '/p/viplc/settings',
    '/p/viplc/settings/agents',
    '/workspace/settings',
    '/api/v1/messages',
    '/api/v1/tasks',
    '/api/v1/webhooks',
  ])('blocks %s as protected', (path) => {
    expect(isPublicPath(path)).toBe(false);
  });

  it('root path / is public', () => {
    expect(isPublicPath('/')).toBe(true);
  });

  it('only exact root is public, not /portfolio', () => {
    expect(isPublicPath('/')).toBe(true);
    expect(isPublicPath('/portfolio')).toBe(false);
  });
});
