/**
 * Tests for sensitive data redaction.
 */

import { describe, it, expect } from 'vitest';
import {
  redactString,
  redactObject,
  redactHeaders,
  isSensitiveKey,
  safeErrorMessage,
} from '@/lib/security/redact';

describe('redactString', () => {
  it('redacts API keys', () => {
    const input = 'key=projectos_pat_abcdef1234567890abcdef1234567890abcdef12345678';
    expect(redactString(input)).toContain('projectos_pat_****');
    expect(redactString(input)).not.toContain('abcdef1234567890');
  });

  it('redacts OAuth access tokens', () => {
    const input = 'token: pos_at_abcdef1234567890abcdef1234567890';
    expect(redactString(input)).toContain('pos_at_****');
  });

  it('redacts OAuth refresh tokens', () => {
    const input = 'refresh: pos_rt_abcdef1234567890abcdef1234567890';
    expect(redactString(input)).toContain('pos_rt_****');
  });

  it('redacts OAuth client secrets', () => {
    const input = 'secret: pos_secret_ABCdef123456_-789012';
    expect(redactString(input)).toContain('pos_secret_****');
  });

  it('redacts JWT tokens', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.abcdefghij_klmnopqrs';
    expect(redactString(jwt)).toBe('[JWT REDACTED]');
  });

  it('redacts Bearer token headers', () => {
    const input = 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9sometoken123';
    expect(redactString(input)).toContain('Bearer [REDACTED]');
  });

  it('redacts bcrypt hashes', () => {
    const hash = '$2b$12$LJ3m4ys5GlPK4Rl5FG5RZeXk5RdJ5dG5fH3j4Ks5Lt6Mu7Nv8Ow9P';
    expect(redactString(hash)).toBe('[BCRYPT REDACTED]');
  });

  it('leaves normal text unchanged', () => {
    const input = 'Hello, this is a normal log message';
    expect(redactString(input)).toBe(input);
  });
});

describe('isSensitiveKey', () => {
  it('detects known sensitive keys', () => {
    expect(isSensitiveKey('password')).toBe(true);
    expect(isSensitiveKey('apiKey')).toBe(true);
    expect(isSensitiveKey('secret')).toBe(true);
    expect(isSensitiveKey('authorization')).toBe(true);
    expect(isSensitiveKey('ANTHROPIC_API_KEY')).toBe(true);
    expect(isSensitiveKey('DATABASE_URL')).toBe(true);
  });

  it('detects fuzzy matches', () => {
    expect(isSensitiveKey('userPassword')).toBe(true);
    expect(isSensitiveKey('my_api_key')).toBe(true);
    expect(isSensitiveKey('jwtToken')).toBe(true);
  });

  it('allows non-sensitive keys', () => {
    expect(isSensitiveKey('name')).toBe(false);
    expect(isSensitiveKey('email')).toBe(false);
    expect(isSensitiveKey('id')).toBe(false);
    expect(isSensitiveKey('createdAt')).toBe(false);
  });
});

describe('redactObject', () => {
  it('redacts sensitive fields', () => {
    const input = {
      id: '123',
      name: 'Test User',
      password: 'super-secret-password',
      apiKey: 'projectos_pat_abcdef1234567890abcdef1234567890abcdef12345678',
    };

    const result = redactObject(input);
    expect(result.id).toBe('123');
    expect(result.name).toBe('Test User');
    expect(result.password).toBe('[REDACTED]');
    expect(result.apiKey).toBe('[REDACTED]');
  });

  it('pattern-scans string values in non-sensitive keys', () => {
    const input = {
      message: 'Error authenticating with projectos_pat_abcdef1234567890abcdef1234567890abcdef12345678',
    };

    const result = redactObject(input);
    expect(result.message).toContain('projectos_pat_****');
  });

  it('handles nested objects', () => {
    const input = {
      user: {
        id: '123',
        auth: {
          token: 'secret-token',
          refreshToken: 'another-secret',
        },
      },
    };

    const result = redactObject(input);
    const user = result.user as Record<string, unknown>;
    expect(user.id).toBe('123');
    const auth = user.auth as Record<string, unknown>;
    expect(auth.token).toBe('[REDACTED]');
    expect(auth.refreshToken).toBe('[REDACTED]');
  });

  it('handles arrays', () => {
    const input = {
      items: [
        { name: 'item1', secret: 'abc' },
        { name: 'item2', secret: 'def' },
      ],
    };

    const result = redactObject(input);
    expect((result.items as Array<Record<string, unknown>>)[0].name).toBe('item1');
    expect((result.items as Array<Record<string, unknown>>)[0].secret).toBe('[REDACTED]');
  });

  it('handles null and undefined', () => {
    expect(redactObject(null)).toBeNull();
    expect(redactObject(undefined)).toBeUndefined();
  });

  it('respects max depth', () => {
    // Create a deeply nested object
    let obj: Record<string, unknown> = { value: 'deep' };
    for (let i = 0; i < 15; i++) {
      obj = { nested: obj };
    }

    const result = redactObject(obj, 5);
    // After max depth, it should return '[MAX DEPTH]'
    let current: unknown = result;
    for (let i = 0; i < 6; i++) {
      if (typeof current === 'object' && current !== null) {
        current = (current as Record<string, unknown>).nested;
      }
    }
    expect(current).toBe('[MAX DEPTH]');
  });
});

describe('safeErrorMessage', () => {
  it('redacts secrets from Error messages', () => {
    const err = new Error('Failed with key projectos_pat_abcdef1234567890abcdef1234567890abcdef12345678');
    const msg = safeErrorMessage(err);
    expect(msg).toContain('projectos_pat_****');
    expect(msg).not.toContain('abcdef1234567890');
  });

  it('handles string errors', () => {
    expect(safeErrorMessage('plain error')).toBe('plain error');
  });

  it('handles unknown errors', () => {
    expect(safeErrorMessage(42)).toBe('Unknown error');
    expect(safeErrorMessage(null)).toBe('Unknown error');
  });
});

describe('redactHeaders', () => {
  it('redacts sensitive headers', () => {
    const headers = {
      'content-type': 'application/json',
      authorization: 'Bearer some-long-secret-token-value',
      cookie: 'session=abc123',
    };

    const result = redactHeaders(headers);
    expect(result['content-type']).toBe('application/json');
    expect(result.authorization).toBe('[REDACTED]');
    expect(result.cookie).toBe('[REDACTED]');
  });

  it('works with Headers object', () => {
    const headers = new Headers();
    headers.set('Content-Type', 'application/json');
    headers.set('Authorization', 'Bearer test');

    const result = redactHeaders(headers);
    expect(result['content-type']).toBe('application/json');
    expect(result['authorization']).toBe('[REDACTED]');
  });
});
