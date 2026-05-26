/**
 * Shared REST API helpers — auth, error responses, JSON parsing.
 *
 * All /api/v1/* endpoints reuse these for consistent behavior.
 */

import { NextResponse } from 'next/server';
import { authenticateMcpRequest, type McpIdentity } from '@/lib/mcp/auth';
import { getRateLimiter } from '@/lib/perf/rate-limiter';

// ── Standard error codes (matches MCP error codes) ───────────────

export const API_ERRORS = {
  UNAUTHORIZED: { code: -32001, status: 401, message: 'Unauthorized: invalid or missing Bearer token' },
  FORBIDDEN: { code: -32001, status: 403, message: 'Permission denied' },
  VALIDATION: { code: -32003, status: 400, message: 'Validation error' },
  NOT_FOUND: { code: -32004, status: 404, message: 'Resource not found' },
  RATE_LIMITED: { code: -32005, status: 429, message: 'Rate limit exceeded' },
  INTERNAL: { code: -32000, status: 500, message: 'Internal server error' },
} as const;

// ── Response helpers ─────────────────────────────────────────────

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(
  error: (typeof API_ERRORS)[keyof typeof API_ERRORS],
  details?: Record<string, unknown>
) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...details,
      },
    },
    { status: error.status }
  );
}

export function jsonValidationError(issues: unknown) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: API_ERRORS.VALIDATION.code,
        message: API_ERRORS.VALIDATION.message,
        issues,
      },
    },
    { status: API_ERRORS.VALIDATION.status }
  );
}

// ── Auth helper ──────────────────────────────────────────────────

/**
 * Authenticate a REST API request with optional rate limiting.
 * Returns identity or error response.
 */
export async function authenticateRequest(
  request: Request,
  rateLimitTier: string = 'api'
): Promise<{ identity: McpIdentity } | { error: NextResponse }> {
  const identity = await authenticateMcpRequest(request);
  if (!identity) {
    return { error: jsonError(API_ERRORS.UNAUTHORIZED) };
  }

  // Rate limit check
  const limiter = getRateLimiter(rateLimitTier);
  const result = limiter.check(identity.id);
  if (!result.allowed) {
    const response = NextResponse.json(
      {
        ok: false,
        error: {
          code: API_ERRORS.RATE_LIMITED.code,
          message: API_ERRORS.RATE_LIMITED.message,
        },
      },
      { status: 429 }
    );
    response.headers.set('Retry-After', String(result.retryAfter));
    response.headers.set('X-RateLimit-Limit', String(result.limit));
    response.headers.set('X-RateLimit-Remaining', '0');
    response.headers.set('X-RateLimit-Reset', String(result.resetAt));
    return { error: response };
  }

  return { identity };
}

// ── Body parser ──────────────────────────────────────────────────

/**
 * Parse JSON body. Returns parsed object or error response.
 */
export async function parseJsonBody(
  request: Request
): Promise<{ body: unknown } | { error: NextResponse }> {
  try {
    const body = await request.json();
    return { body };
  } catch {
    return {
      error: jsonError(API_ERRORS.VALIDATION, {
        message: 'Invalid JSON body',
      }),
    };
  }
}

export type { McpIdentity };
