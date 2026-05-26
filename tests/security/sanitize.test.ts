/**
 * Tests for input sanitization utilities.
 */

import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  stripHtml,
  stripControlChars,
  isSafePathSegment,
  sanitizePath,
  truncate,
  sanitizeText,
  isValidHttpUrl,
  isValidWebhookUrl,
  escapeLikePattern,
} from '@/lib/security/sanitize';

describe('escapeHtml', () => {
  it('escapes all dangerous characters', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;'
    );
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });

  it('escapes backticks and single quotes', () => {
    expect(escapeHtml("`hello'")).toBe('&#x60;hello&#x27;');
  });

  it('leaves safe text unchanged', () => {
    expect(escapeHtml('Hello, World!')).toBe('Hello, World!');
  });
});

describe('stripHtml', () => {
  it('removes HTML tags', () => {
    expect(stripHtml('<b>bold</b> text')).toBe('bold text');
  });

  it('removes script tags', () => {
    expect(stripHtml('<script>alert(1)</script>safe')).toBe('alert(1)safe');
  });

  it('handles nested tags', () => {
    expect(stripHtml('<div><p>hello</p></div>')).toBe('hello');
  });
});

describe('stripControlChars', () => {
  it('removes null bytes', () => {
    expect(stripControlChars('hello\x00world')).toBe('helloworld');
  });

  it('preserves newlines and tabs', () => {
    expect(stripControlChars('line1\nline2\ttab')).toBe('line1\nline2\ttab');
  });

  it('removes bell and backspace', () => {
    expect(stripControlChars('a\x07b\x08c')).toBe('abc');
  });
});

describe('isSafePathSegment', () => {
  it('accepts normal filenames', () => {
    expect(isSafePathSegment('readme.md')).toBe(true);
    expect(isSafePathSegment('my-file_v2.txt')).toBe(true);
  });

  it('rejects dot-dot traversal', () => {
    expect(isSafePathSegment('..')).toBe(false);
    expect(isSafePathSegment('..secret')).toBe(false);
  });

  it('rejects path separators', () => {
    expect(isSafePathSegment('a/b')).toBe(false);
    expect(isSafePathSegment('a\\b')).toBe(false);
  });

  it('rejects empty strings', () => {
    expect(isSafePathSegment('')).toBe(false);
  });

  it('rejects null bytes', () => {
    expect(isSafePathSegment('file\x00.txt')).toBe(false);
  });

  it('rejects Windows special characters', () => {
    expect(isSafePathSegment('file<name')).toBe(false);
    expect(isSafePathSegment('file:name')).toBe(false);
    expect(isSafePathSegment('file*name')).toBe(false);
  });

  it('rejects overly long segments', () => {
    expect(isSafePathSegment('a'.repeat(256))).toBe(false);
  });
});

describe('sanitizePath', () => {
  it('accepts valid relative paths', () => {
    expect(sanitizePath('docs/readme.md')).toBe('docs/readme.md');
    expect(sanitizePath('src/lib/auth.ts')).toBe('src/lib/auth.ts');
  });

  it('normalizes backslashes', () => {
    expect(sanitizePath('docs\\readme.md')).toBe('docs/readme.md');
  });

  it('rejects absolute paths', () => {
    expect(sanitizePath('/etc/passwd')).toBeNull();
    expect(sanitizePath('C:\\Windows\\System32')).toBeNull();
  });

  it('rejects traversal', () => {
    expect(sanitizePath('../../../etc/passwd')).toBeNull();
    expect(sanitizePath('docs/../../secret')).toBeNull();
  });

  it('rejects null bytes', () => {
    expect(sanitizePath('file\x00.txt')).toBeNull();
  });

  it('rejects empty input', () => {
    expect(sanitizePath('')).toBeNull();
  });
});

describe('truncate', () => {
  it('does not truncate short strings', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('truncates with ellipsis', () => {
    expect(truncate('hello world', 8)).toBe('hello...');
  });
});

describe('sanitizeText', () => {
  it('strips control characters', () => {
    expect(sanitizeText('hello\x00\x07world')).toBe('helloworld');
  });

  it('trims whitespace', () => {
    expect(sanitizeText('  hello  ')).toBe('hello');
  });

  it('enforces max length', () => {
    const long = 'a'.repeat(20_000);
    expect(sanitizeText(long, { maxLength: 100 }).length).toBe(100);
  });

  it('optionally strips HTML', () => {
    expect(sanitizeText('<b>bold</b>', { stripTags: true })).toBe('bold');
  });
});

describe('isValidHttpUrl', () => {
  it('accepts https URLs', () => {
    expect(isValidHttpUrl('https://example.com')).toBe(true);
  });

  it('accepts http URLs', () => {
    expect(isValidHttpUrl('http://localhost:3000')).toBe(true);
  });

  it('rejects javascript: URLs', () => {
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
  });

  it('rejects data: URLs', () => {
    expect(isValidHttpUrl('data:text/html,<h1>hi</h1>')).toBe(false);
  });

  it('rejects invalid URLs', () => {
    expect(isValidHttpUrl('not-a-url')).toBe(false);
  });
});

describe('isValidWebhookUrl', () => {
  it('accepts HTTP in non-strict mode', () => {
    expect(isValidWebhookUrl('http://localhost:8080/hook')).toBe(true);
  });

  it('rejects HTTP in strict mode', () => {
    expect(isValidWebhookUrl('http://example.com/hook', true)).toBe(false);
  });

  it('accepts HTTPS in strict mode', () => {
    expect(isValidWebhookUrl('https://example.com/hook', true)).toBe(true);
  });
});

describe('escapeLikePattern', () => {
  it('escapes percent signs', () => {
    const result = escapeLikePattern('50%');
    expect(result).toContain('%');
    expect(result.length).toBe(4); // '5','0','\','%'
  });

  it('escapes underscores', () => {
    const result = escapeLikePattern('user_name');
    expect(result.length).toBe(10); // 'user' + '\' + '_' + 'name'
  });

  it('escapes backslashes first', () => {
    // Input: 'a\b' → should become 'a\\b' (backslash doubled)
    const result = escapeLikePattern('a\\b');
    expect(result).toBe('a\\\\b');
  });

  it('leaves normal text unchanged', () => {
    expect(escapeLikePattern('hello')).toBe('hello');
  });
});
