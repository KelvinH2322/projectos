/**
 * Tests for security headers.
 */

import { describe, it, expect } from 'vitest';
import { buildCsp, getSecurityHeaders, applySecurityHeaders } from '@/lib/security/headers';

describe('buildCsp', () => {
  it('returns a valid CSP string', () => {
    const csp = buildCsp();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('relaxes CSP in dev mode', () => {
    const csp = buildCsp({ isDev: true });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain('ws:');
    expect(csp).not.toContain('upgrade-insecure-requests');
  });

  it('adds nonce in production mode', () => {
    const csp = buildCsp({ nonce: 'abc123' });
    expect(csp).toContain("'nonce-abc123'");
    expect(csp).toContain("'strict-dynamic'");
  });

  it('ignores nonce in dev mode', () => {
    const csp = buildCsp({ nonce: 'abc123', isDev: true });
    expect(csp).not.toContain('nonce');
    expect(csp).toContain("'unsafe-eval'");
  });
});

describe('getSecurityHeaders', () => {
  it('returns all required security headers', () => {
    const headers = getSecurityHeaders();

    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Content-Security-Policy']).toBeDefined();
    expect(headers['Permissions-Policy']).toContain('camera=()');
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin');
    expect(headers['Cross-Origin-Resource-Policy']).toBe('same-origin');
    expect(headers['X-DNS-Prefetch-Control']).toBe('off');
    expect(headers['X-Download-Options']).toBe('noopen');
    expect(headers['X-Permitted-Cross-Domain-Policies']).toBe('none');
    expect(headers['X-XSS-Protection']).toBe('0');
  });

  it('excludes HSTS by default', () => {
    const headers = getSecurityHeaders();
    expect(headers['Strict-Transport-Security']).toBeUndefined();
  });

  it('includes HSTS when requested', () => {
    const headers = getSecurityHeaders({ includeHsts: true });
    expect(headers['Strict-Transport-Security']).toContain('max-age=63072000');
    expect(headers['Strict-Transport-Security']).toContain('includeSubDomains');
    expect(headers['Strict-Transport-Security']).toContain('preload');
  });
});

describe('applySecurityHeaders', () => {
  it('sets all headers on a response-like object', () => {
    const headerStore: Record<string, string> = {};
    const response = {
      headers: {
        set(name: string, value: string) {
          headerStore[name] = value;
        },
      },
    };

    applySecurityHeaders(response);
    expect(headerStore['X-Frame-Options']).toBe('DENY');
    expect(headerStore['Content-Security-Policy']).toBeDefined();
    expect(Object.keys(headerStore).length).toBeGreaterThanOrEqual(10);
  });
});
