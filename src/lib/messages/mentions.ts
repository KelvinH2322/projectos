/**
 * @mention parser.
 *
 * Source: docs/spec-v2/07-UI-DESIGN.md §1.3 (Conversation composer)
 *
 * Parses:
 *   @username     — user mention by display name slug
 *   @role         — role mention (resolved to primary agent in service)
 *   @all          — channel-wide mention
 *
 * Roles match exact built-in slug or custom role slug. To distinguish
 * from username, the service layer needs context — this parser returns
 * tokens and the SERVICE decides "is this @khoa a user or unknown".
 *
 * Conservative rule: tokens are parsed as `{ kind: 'unresolved', token: 'khoa' }`.
 * Service then resolves against participant list + role list.
 */

import {
  BUILTIN_ROLES,
  findBuiltinRole,
  type RoleDefinition,
} from '@/lib/auth/roles';

export type MentionToken =
  | { kind: 'user'; id: string; displayName: string; raw: string }
  | { kind: 'role'; role: string; raw: string }
  | { kind: 'all'; raw: string }
  | { kind: 'unresolved'; token: string; raw: string };

/**
 * Lightweight parse — extract @-tokens without resolving against participants.
 * Caller resolves via `resolveMentions(tokens, ctx)`.
 */
export function parseMentionTokens(content: string): string[] {
  // Match @word where word = lowercase letters, digits, underscore, hyphen
  // Word must be at start of string or preceded by whitespace
  const tokens: string[] = [];
  const regex = /(^|\s)@([a-zA-Z0-9_-]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    tokens.push(match[2]);
  }
  return tokens;
}

export interface MentionResolutionContext {
  /** Known participants in the project — for user matching. */
  participants: Array<{ id: string; slug: string; displayName: string }>;
  /** Custom roles defined for this project. */
  customRoles?: readonly RoleDefinition[];
}

/**
 * Parse + resolve mentions against context.
 * Returns canonical tokens for service consumption.
 */
export function parseMentions(
  content: string,
  ctx?: MentionResolutionContext
): MentionToken[] {
  const rawTokens = parseMentionTokens(content);
  const result: MentionToken[] = [];
  const builtinSlugs = new Set(BUILTIN_ROLES.map((r) => r.slug));
  const customRoleSlugs = new Set(
    (ctx?.customRoles ?? []).map((r) => r.slug)
  );

  for (const token of rawTokens) {
    const lower = token.toLowerCase();

    if (lower === 'all') {
      result.push({ kind: 'all', raw: `@${token}` });
      continue;
    }

    if (builtinSlugs.has(lower) || customRoleSlugs.has(lower)) {
      result.push({ kind: 'role', role: lower, raw: `@${token}` });
      continue;
    }

    // Also accept role aliases: @pmo → pmo_advisor (shorthand)
    const alias = roleAlias(lower);
    if (alias) {
      result.push({ kind: 'role', role: alias, raw: `@${token}` });
      continue;
    }

    if (ctx) {
      const participant = ctx.participants.find(
        (p) =>
          p.slug.toLowerCase() === lower ||
          slugify(p.displayName) === lower
      );
      if (participant) {
        result.push({
          kind: 'user',
          id: participant.id,
          displayName: participant.displayName,
          raw: `@${token}`,
        });
        continue;
      }
    }

    result.push({ kind: 'unresolved', token: lower, raw: `@${token}` });
  }

  return result;
}

/**
 * Shorthand → full role slug mapping.
 */
function roleAlias(short: string): string | null {
  const aliases: Record<string, string> = {
    pmo: 'pmo_advisor',
    qa: 'qa_reviewer',
    arch: 'architect',
    code: 'code_reviewer',
    scrum: 'scrum_master',
    docs: 'doc_curator',
    doc: 'doc_curator',
  };
  return aliases[short] ?? null;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Convenience: extract just the role mentions (for notification routing).
 */
export function extractRoleMentions(tokens: MentionToken[]): string[] {
  return tokens
    .filter((t): t is Extract<MentionToken, { kind: 'role' }> => t.kind === 'role')
    .map((t) => t.role);
}

/**
 * Convenience: extract just the user IDs mentioned.
 */
export function extractUserIds(tokens: MentionToken[]): string[] {
  return tokens
    .filter((t): t is Extract<MentionToken, { kind: 'user' }> => t.kind === 'user')
    .map((t) => t.id);
}
