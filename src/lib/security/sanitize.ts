/**
 * Input Sanitization — Tuần 16
 *
 * Reusable utilities for cleaning user-supplied input to prevent
 * XSS, path traversal, and injection attacks.
 *
 * Used across API routes, form handlers, and UI rendering.
 */

// ── HTML Entity Encoding ────────────────────────────────────────

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '/': '&#x2F;',
  '`': '&#x60;',
};

const HTML_ESCAPE_REGEX = /[&<>"'/`]/g;

/**
 * Escape HTML special characters to prevent XSS in text content.
 * Use when inserting user text into HTML (outside of React JSX,
 * which auto-escapes).
 */
export function escapeHtml(input: string): string {
  return input.replace(HTML_ESCAPE_REGEX, (char) => HTML_ESCAPE_MAP[char] || char);
}

// ── Strip HTML Tags ─────────────────────────────────────────────

/**
 * Remove all HTML tags from a string.
 * Use for plain-text fields where no markup is expected.
 */
export function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, '');
}

// ── Control Character Removal ───────────────────────────────────

/**
 * Remove control characters (except newline, tab, carriage return).
 * Prevents null-byte injection and invisible character attacks.
 */
export function stripControlChars(input: string): string {
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

// ── Path Traversal Protection ───────────────────────────────────

/**
 * Validate a path segment to prevent directory traversal.
 * Returns true if the segment is safe (no '..' or path separators).
 */
export function isSafePathSegment(segment: string): boolean {
  if (!segment || segment.length === 0) return false;
  if (segment.length > 255) return false; // Max filename length
  if (segment === '.' || segment === '..') return false;
  if (segment.includes('..')) return false;
  // No path separators
  if (/[/\\]/.test(segment)) return false;
  // No null bytes
  if (segment.includes('\0')) return false;
  // No special filesystem characters on Windows
  if (/[<>:"|?*]/.test(segment)) return false;
  return true;
}

/**
 * Normalize and validate a relative file path.
 * Rejects absolute paths and traversal attempts.
 * Returns null if the path is unsafe.
 */
export function sanitizePath(input: string): string | null {
  if (!input || typeof input !== 'string') return null;

  // Reject absolute paths
  if (input.startsWith('/') || input.startsWith('\\')) return null;
  if (/^[a-zA-Z]:/.test(input)) return null; // Windows drive letter

  // Normalize separators
  const normalized = input.replace(/\\/g, '/');

  // Reject any traversal
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (seg === '..') return null;
    if (seg.includes('\0')) return null;
  }

  // Reject if resolved path goes above root
  let depth = 0;
  for (const seg of segments) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      depth--;
      if (depth < 0) return null;
    } else {
      depth++;
    }
  }

  return normalized;
}

// ── String Length Enforcement ────────────────────────────────────

/**
 * Truncate a string to a maximum length, adding ellipsis if truncated.
 */
export function truncate(input: string, maxLength: number): string {
  if (input.length <= maxLength) return input;
  return input.slice(0, maxLength - 3) + '...';
}

// ── Sanitize User Text Input ────────────────────────────────────

/**
 * Full sanitization pipeline for user-supplied text.
 * Strips control chars, limits length, optionally strips HTML.
 */
export function sanitizeText(
  input: string,
  options: {
    maxLength?: number;
    stripTags?: boolean;
  } = {}
): string {
  const { maxLength = 10_000, stripTags = false } = options;

  let result = stripControlChars(input);

  if (stripTags) {
    result = stripHtml(result);
  }

  result = result.trim();

  if (result.length > maxLength) {
    result = result.slice(0, maxLength);
  }

  return result;
}

// ── URL Validation ──────────────────────────────────────────────

/**
 * Validate a URL string. Only allows http(s) protocols.
 * Rejects javascript:, data:, and other dangerous schemes.
 */
export function isValidHttpUrl(input: string): boolean {
  try {
    const url = new URL(input);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validate a webhook URL. Must be HTTPS in production.
 */
export function isValidWebhookUrl(input: string, requireHttps = false): boolean {
  if (!isValidHttpUrl(input)) return false;
  if (requireHttps) {
    const url = new URL(input);
    return url.protocol === 'https:';
  }
  return true;
}

// ── SQL-like Pattern Sanitization ───────────────────────────────

/**
 * Escape special characters in LIKE/ILIKE patterns.
 * Use when building Drizzle `like()` queries from user input.
 */
export function escapeLikePattern(input: string): string {
  // Backslash first — so it doesn't double-escape the others
  return input
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
}
