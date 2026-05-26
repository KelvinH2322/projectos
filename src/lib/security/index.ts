/**
 * Security module — Tuần 16.
 *
 * Re-exports all security utilities for convenient imports:
 *   import { escapeHtml, redactObject, validateOrigin } from '@/lib/security';
 */

export {
  buildCsp,
  getSecurityHeaders,
  applySecurityHeaders,
  type SecurityHeadersOptions,
} from './headers';

export {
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
} from './sanitize';

export {
  validateOrigin,
  generateCsrfToken,
  getCsrfCookieName,
  getCsrfHeaderName,
  validateCsrfToken,
  type OriginCheckResult,
} from './csrf';

export {
  redactString,
  redactObject,
  redactHeaders,
  isSensitiveKey,
  safeErrorMessage,
} from './redact';
