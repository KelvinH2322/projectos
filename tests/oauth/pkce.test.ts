/**
 * Tests for PKCE (Proof Key for Code Exchange) — RFC 7636.
 */

import { describe, it, expect } from 'vitest';
import {
  generateCodeVerifier,
  computeCodeChallenge,
  verifyCodeChallenge,
  isValidCodeVerifier,
} from '@/lib/oauth/pkce';

describe('PKCE', () => {
  describe('generateCodeVerifier', () => {
    it('generates a verifier of default length 64', () => {
      const verifier = generateCodeVerifier();
      expect(verifier.length).toBe(64);
    });

    it('generates a verifier of custom length', () => {
      const verifier = generateCodeVerifier(43);
      expect(verifier.length).toBe(43);
    });

    it('generates URL-safe characters only', () => {
      const verifier = generateCodeVerifier(128);
      expect(isValidCodeVerifier(verifier)).toBe(true);
    });

    it('generates unique verifiers', () => {
      const a = generateCodeVerifier();
      const b = generateCodeVerifier();
      expect(a).not.toBe(b);
    });
  });

  describe('computeCodeChallenge', () => {
    it('produces a base64url string', () => {
      const verifier = generateCodeVerifier();
      const challenge = computeCodeChallenge(verifier);
      // SHA256 → 32 bytes → ~43 base64url chars
      expect(challenge.length).toBe(43);
      expect(challenge).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it('is deterministic for same input', () => {
      const verifier = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG';
      const a = computeCodeChallenge(verifier);
      const b = computeCodeChallenge(verifier);
      expect(a).toBe(b);
    });

    it('produces different challenges for different verifiers', () => {
      const a = computeCodeChallenge(generateCodeVerifier());
      const b = computeCodeChallenge(generateCodeVerifier());
      expect(a).not.toBe(b);
    });
  });

  describe('verifyCodeChallenge', () => {
    it('returns true for matching verifier/challenge pair', () => {
      const verifier = generateCodeVerifier();
      const challenge = computeCodeChallenge(verifier);
      expect(verifyCodeChallenge(verifier, challenge)).toBe(true);
    });

    it('returns false for wrong verifier', () => {
      const verifier = generateCodeVerifier();
      const challenge = computeCodeChallenge(verifier);
      const wrongVerifier = generateCodeVerifier();
      expect(verifyCodeChallenge(wrongVerifier, challenge)).toBe(false);
    });

    it('returns false for tampered challenge', () => {
      const verifier = generateCodeVerifier();
      const challenge = computeCodeChallenge(verifier);
      const tampered = challenge.slice(0, -1) + (challenge.endsWith('A') ? 'B' : 'A');
      expect(verifyCodeChallenge(verifier, tampered)).toBe(false);
    });

    it('returns false for empty strings', () => {
      expect(verifyCodeChallenge('', '')).toBe(false);
    });
  });

  describe('isValidCodeVerifier', () => {
    it('accepts valid verifier (43 chars)', () => {
      expect(isValidCodeVerifier('a'.repeat(43))).toBe(true);
    });

    it('accepts valid verifier (128 chars)', () => {
      expect(isValidCodeVerifier('a'.repeat(128))).toBe(true);
    });

    it('accepts URL-safe chars: letters, digits, -, ., _, ~', () => {
      expect(isValidCodeVerifier('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop01234567-._~')).toBe(true);
    });

    it('rejects too short (42 chars)', () => {
      expect(isValidCodeVerifier('a'.repeat(42))).toBe(false);
    });

    it('rejects too long (129 chars)', () => {
      expect(isValidCodeVerifier('a'.repeat(129))).toBe(false);
    });

    it('rejects special characters', () => {
      expect(isValidCodeVerifier('a'.repeat(42) + '!')).toBe(false);
    });

    it('rejects non-strings', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(isValidCodeVerifier(null as any)).toBe(false);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(isValidCodeVerifier(123 as any)).toBe(false);
    });
  });
});
