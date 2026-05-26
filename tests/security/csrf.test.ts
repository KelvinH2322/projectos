/**
 * Tests for CSRF protection.
 */

import { describe, it, expect } from 'vitest';
import {
  validateOrigin,
  generateCsrfToken,
  getCsrfCookieName,
  getCsrfHeaderName,
  validateCsrfToken,
} from '@/lib/security/csrf';

describe('validateOrigin', () => {
  function mockRequest(options: {
    origin?: string;
    referer?: string;
    url?: string;
  }) {
    return {
      headers: {
        get(name: string) {
          if (name === 'origin') return options.origin ?? null;
          if (name === 'referer') return options.referer ?? null;
          return null;
        },
      },
      nextUrl: options.url ? { origin: new URL(options.url).origin } : undefined,
      url: options.url,
    };
  }

  it('accepts matching origin', () => {
    const req = mockRequest({
      origin: 'https://app.projectos.dev',
      url: 'https://app.projectos.dev/api/tasks',
    });
    expect(validateOrigin(req).valid).toBe(true);
  });

  it('rejects mismatching origin', () => {
    const req = mockRequest({
      origin: 'https://evil.com',
      url: 'https://app.projectos.dev/api/tasks',
    });
    const result = validateOrigin(req);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('origin_mismatch');
  });

  it('falls back to referer when origin is absent', () => {
    const req = mockRequest({
      referer: 'https://app.projectos.dev/settings',
      url: 'https://app.projectos.dev/api/tasks',
    });
    expect(validateOrigin(req).valid).toBe(true);
  });

  it('rejects mismatching referer', () => {
    const req = mockRequest({
      referer: 'https://evil.com/phishing',
      url: 'https://app.projectos.dev/api/tasks',
    });
    const result = validateOrigin(req);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('referer_mismatch');
  });

  it('allows requests with no origin/referer (non-browser client)', () => {
    const req = mockRequest({
      url: 'https://app.projectos.dev/api/tasks',
    });
    const result = validateOrigin(req);
    expect(result.valid).toBe(true);
    expect(result.reason).toBe('no_origin_header');
  });

  it('handles localhost origins correctly', () => {
    const req = mockRequest({
      origin: 'http://localhost:3000',
      url: 'http://localhost:3000/api/tasks',
    });
    expect(validateOrigin(req).valid).toBe(true);
  });
});

describe('generateCsrfToken', () => {
  it('generates a 64-character hex string', () => {
    const token = generateCsrfToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });

  it('generates unique tokens', () => {
    const t1 = generateCsrfToken();
    const t2 = generateCsrfToken();
    expect(t1).not.toBe(t2);
  });
});

describe('getCsrfCookieName / getCsrfHeaderName', () => {
  it('returns cookie name', () => {
    expect(getCsrfCookieName()).toBe('__projectos_csrf');
  });

  it('returns header name', () => {
    expect(getCsrfHeaderName()).toBe('x-csrf-token');
  });
});

describe('validateCsrfToken', () => {
  it('validates matching tokens', () => {
    const token = generateCsrfToken();
    expect(validateCsrfToken(token, token)).toBe(true);
  });

  it('rejects mismatching tokens', () => {
    const t1 = generateCsrfToken();
    const t2 = generateCsrfToken();
    expect(validateCsrfToken(t1, t2)).toBe(false);
  });

  it('rejects undefined values', () => {
    expect(validateCsrfToken(undefined, 'abc')).toBe(false);
    expect(validateCsrfToken('abc', undefined)).toBe(false);
    expect(validateCsrfToken(undefined, undefined)).toBe(false);
  });

  it('rejects different-length strings', () => {
    expect(validateCsrfToken('short', 'longerlonger')).toBe(false);
  });
});
