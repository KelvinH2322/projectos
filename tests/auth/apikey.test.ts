import { describe, it, expect } from 'vitest';
import {
  generateApiKey,
  hashApiKey,
  verifyApiKey,
  keyPrefix,
  isWellFormedKey,
  KEY_PREFIX,
  HEX_LENGTH,
} from '@/lib/auth/apikey';

describe('generateApiKey', () => {
  it('returns a string with correct prefix', () => {
    const key = generateApiKey();
    expect(key.startsWith(KEY_PREFIX)).toBe(true);
  });

  it('total length = prefix + 48 hex', () => {
    const key = generateApiKey();
    expect(key.length).toBe(KEY_PREFIX.length + HEX_LENGTH);
  });

  it('hex part is lowercase hex', () => {
    const key = generateApiKey();
    const tail = key.slice(KEY_PREFIX.length);
    expect(tail).toMatch(/^[0-9a-f]+$/);
  });

  it('keys are unique across many generations', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) seen.add(generateApiKey());
    expect(seen.size).toBe(100);
  });
});

describe('isWellFormedKey', () => {
  it('accepts generated keys', () => {
    expect(isWellFormedKey(generateApiKey())).toBe(true);
  });

  it('rejects missing prefix', () => {
    expect(isWellFormedKey('abc123'.padEnd(KEY_PREFIX.length + HEX_LENGTH, '0'))).toBe(false);
  });

  it('rejects wrong length', () => {
    expect(isWellFormedKey(KEY_PREFIX + 'abc')).toBe(false);
  });

  it('rejects non-hex tail', () => {
    expect(isWellFormedKey(KEY_PREFIX + 'XYZ'.padEnd(HEX_LENGTH, 'X'))).toBe(false);
  });

  it('rejects non-strings', () => {
    expect(isWellFormedKey(123 as unknown as string)).toBe(false);
    expect(isWellFormedKey(null as unknown as string)).toBe(false);
  });
});

describe('keyPrefix', () => {
  it('returns first 18 chars', () => {
    const key = generateApiKey();
    expect(keyPrefix(key).length).toBe(18);
    expect(keyPrefix(key)).toBe(key.slice(0, 18));
  });
});

describe('hashApiKey + verifyApiKey roundtrip', () => {
  it('hash + verify succeeds with same key', async () => {
    const key = generateApiKey();
    const hash = await hashApiKey(key);
    expect(await verifyApiKey(key, hash)).toBe(true);
  });

  it('verify fails with different key', async () => {
    const a = generateApiKey();
    const b = generateApiKey();
    const hash = await hashApiKey(a);
    expect(await verifyApiKey(b, hash)).toBe(false);
  });

  it('verify fails with corrupt hash', async () => {
    const key = generateApiKey();
    expect(await verifyApiKey(key, 'not-a-bcrypt-hash')).toBe(false);
  });

  it('hashApiKey throws on malformed input', async () => {
    await expect(hashApiKey('bad')).rejects.toThrow(/malformed/);
  });

  it('verify rejects malformed plaintext', async () => {
    const hash = await hashApiKey(generateApiKey());
    expect(await verifyApiKey('not-a-key', hash)).toBe(false);
  });

  it('hashes differ even for identical input (salt)', async () => {
    const key = generateApiKey();
    const h1 = await hashApiKey(key);
    const h2 = await hashApiKey(key);
    expect(h1).not.toBe(h2);
    // but both verify correctly
    expect(await verifyApiKey(key, h1)).toBe(true);
    expect(await verifyApiKey(key, h2)).toBe(true);
  });
});
