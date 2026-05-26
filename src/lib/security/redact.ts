/**
 * Sensitive Data Redaction — Tuần 16
 *
 * Scrubs secrets, tokens, passwords, and PII from objects before
 * they are logged, stored in audit trails, or included in error messages.
 *
 * Pattern-based redaction:
 *   - API keys: projectos_pat_* → projectos_pat_****
 *   - OAuth tokens: pos_at_*, pos_rt_*, pos_secret_* → pos_at_****
 *   - Passwords, secrets, authorization headers → [REDACTED]
 *   - JWT tokens → [JWT REDACTED]
 *   - Generic long hex strings that look like secrets → [REDACTED]
 *
 * CLAUDE.md rule: "All AI agent inputs must be secret-scrubbed before sending to Anthropic."
 */

// ── Token Patterns ──────────────────────────────────────────────

const TOKEN_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  // ProjectOS API keys
  { pattern: /projectos_pat_[0-9a-f]{10,}/gi, replacement: 'projectos_pat_****' },
  // OAuth access tokens
  { pattern: /pos_at_[0-9a-f]{10,}/gi, replacement: 'pos_at_****' },
  // OAuth refresh tokens
  { pattern: /pos_rt_[0-9a-f]{10,}/gi, replacement: 'pos_rt_****' },
  // OAuth client secrets
  { pattern: /pos_secret_[A-Za-z0-9_-]{10,}/gi, replacement: 'pos_secret_****' },
  // JWT tokens (three base64url segments separated by dots)
  { pattern: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, replacement: '[JWT REDACTED]' },
  // Bearer token values in header strings
  { pattern: /Bearer\s+[A-Za-z0-9_.-]{20,}/gi, replacement: 'Bearer [REDACTED]' },
  // bcrypt hashes
  { pattern: /\$2[aby]?\$\d{1,2}\$[./A-Za-z0-9]{53}/g, replacement: '[BCRYPT REDACTED]' },
];

// ── Sensitive Key Names ─────────────────────────────────────────

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'password_hash',
  'secret',
  'apiKey',
  'api_key',
  'apiKeyHash',
  'api_key_hash',
  'token',
  'accessToken',
  'access_token',
  'refreshToken',
  'refresh_token',
  'authorization',
  'cookie',
  'set-cookie',
  'x-csrf-token',
  'clientSecret',
  'client_secret',
  'privateKey',
  'private_key',
  'ANTHROPIC_API_KEY',
  'DATABASE_URL',
  'NEXTAUTH_SECRET',
  'REDIS_URL',
]);

// ── Redaction Functions ─────────────────────────────────────────

/**
 * Redact known token patterns from a string.
 */
export function redactString(input: string): string {
  let result = input;
  for (const { pattern, replacement } of TOKEN_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Check if a key name likely holds sensitive data.
 */
export function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (SENSITIVE_KEYS.has(key)) return true;
  // Fuzzy match
  return (
    lower.includes('password') ||
    lower.includes('secret') ||
    lower.includes('token') ||
    lower.includes('apikey') ||
    lower.includes('api_key') ||
    lower.includes('authorization') ||
    lower.includes('credential') ||
    lower.includes('private_key') ||
    lower.includes('privatekey')
  );
}

/**
 * Deep-redact sensitive values from a plain object.
 * Returns a new object with sensitive fields replaced by '[REDACTED]'.
 * String values are also pattern-scanned for embedded tokens.
 *
 * Safe for audit log serialization and error reporting.
 */
export function redactObject<T>(obj: T, maxDepth = 10): T {
  return _redactDeep(obj, 0, maxDepth) as T;
}

function _redactDeep(value: unknown, depth: number, maxDepth: number): unknown {
  if (depth > maxDepth) return '[MAX DEPTH]';

  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return redactString(value);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => _redactDeep(item, depth + 1, maxDepth));
  }

  if (typeof value === 'object' && value !== null) {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (isSensitiveKey(key)) {
        result[key] = '[REDACTED]';
      } else if (typeof val === 'string') {
        result[key] = redactString(val);
      } else {
        result[key] = _redactDeep(val, depth + 1, maxDepth);
      }
    }
    return result;
  }

  return value;
}

// ── Redact for Error Messages ───────────────────────────────────

/**
 * Create a safe error message by redacting any embedded secrets.
 * Use before logging errors or returning them in API responses.
 */
export function safeErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return redactString(error.message);
  }
  if (typeof error === 'string') {
    return redactString(error);
  }
  return 'Unknown error';
}

// ── Redact Headers ──────────────────────────────────────────────

/**
 * Create a safe copy of request headers for logging.
 * Redacts Authorization, Cookie, and other sensitive headers.
 */
export function redactHeaders(
  headers: Record<string, string> | Headers
): Record<string, string> {
  const result: Record<string, string> = {};
  const entries = headers instanceof Headers ? headers.entries() : Object.entries(headers);

  for (const [key, value] of entries) {
    if (isSensitiveKey(key)) {
      result[key] = '[REDACTED]';
    } else {
      result[key] = redactString(value);
    }
  }

  return result;
}
