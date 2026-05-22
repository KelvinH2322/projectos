import { describe, it, expect } from 'vitest';
import {
  parseMentions,
  parseMentionTokens,
  extractRoleMentions,
  extractUserIds,
} from '@/lib/messages/mentions';

const ALICE = '11111111-2222-4333-8444-555555555555';
const BOB = '22222222-3333-4444-9555-666666666666';

const ctx = {
  participants: [
    { id: ALICE, slug: 'alice', displayName: 'Alice' },
    { id: BOB, slug: 'bob', displayName: 'Bob Brown' },
  ],
  customRoles: [
    {
      slug: 'hw_safety',
      name: 'HW Safety',
      description: '',
      isBuiltin: false,
      permissions: [],
      allowedTools: [],
      allowedResources: [],
    },
  ],
};

describe('parseMentionTokens', () => {
  it('finds simple @mention', () => {
    expect(parseMentionTokens('Hi @alice')).toEqual(['alice']);
  });

  it('finds multiple mentions', () => {
    expect(parseMentionTokens('@alice and @bob meet')).toEqual(['alice', 'bob']);
  });

  it('ignores @ not preceded by start or whitespace', () => {
    expect(parseMentionTokens('email@example.com')).toEqual([]);
  });

  it('handles hyphen + underscore in token', () => {
    expect(parseMentionTokens('@pmo_advisor and @scrum-master')).toEqual([
      'pmo_advisor',
      'scrum-master',
    ]);
  });

  it('handles mention at start of string', () => {
    expect(parseMentionTokens('@alice please')).toEqual(['alice']);
  });
});

describe('parseMentions — role detection', () => {
  it('@pmo_advisor → role token', () => {
    const r = parseMentions('@pmo_advisor check this', ctx);
    expect(r).toHaveLength(1);
    expect(r[0].kind).toBe('role');
    if (r[0].kind === 'role') expect(r[0].role).toBe('pmo_advisor');
  });

  it('@pmo (alias) → pmo_advisor role', () => {
    const r = parseMentions('@pmo please', ctx);
    expect(r[0].kind).toBe('role');
    if (r[0].kind === 'role') expect(r[0].role).toBe('pmo_advisor');
  });

  it('@qa → qa_reviewer', () => {
    const r = parseMentions('@qa run tests', ctx);
    expect(r[0].kind).toBe('role');
    if (r[0].kind === 'role') expect(r[0].role).toBe('qa_reviewer');
  });

  it('@arch → architect', () => {
    const r = parseMentions('@arch review', ctx);
    if (r[0].kind === 'role') expect(r[0].role).toBe('architect');
  });

  it('custom role recognized', () => {
    const r = parseMentions('@hw_safety review', ctx);
    expect(r[0].kind).toBe('role');
    if (r[0].kind === 'role') expect(r[0].role).toBe('hw_safety');
  });
});

describe('parseMentions — user detection', () => {
  it('matches participant by slug', () => {
    const r = parseMentions('@alice ping', ctx);
    expect(r[0].kind).toBe('user');
    if (r[0].kind === 'user') {
      expect(r[0].id).toBe(ALICE);
      expect(r[0].displayName).toBe('Alice');
    }
  });

  it('matches participant by slugified display name', () => {
    const r = parseMentions('@bob-brown ping', ctx);
    expect(r[0].kind).toBe('user');
    if (r[0].kind === 'user') expect(r[0].id).toBe(BOB);
  });
});

describe('parseMentions — special', () => {
  it('@all → kind: all', () => {
    const r = parseMentions('@all listen up', ctx);
    expect(r[0].kind).toBe('all');
  });

  it('unknown token → unresolved', () => {
    const r = parseMentions('@nobody knows me', ctx);
    expect(r[0].kind).toBe('unresolved');
    if (r[0].kind === 'unresolved') expect(r[0].token).toBe('nobody');
  });

  it('mixed mentions in one message', () => {
    const r = parseMentions(
      '@alice and @pmo discuss with @hw_safety please',
      ctx
    );
    expect(r).toHaveLength(3);
    expect(r[0].kind).toBe('user');
    expect(r[1].kind).toBe('role');
    expect(r[2].kind).toBe('role');
  });
});

describe('extractRoleMentions / extractUserIds', () => {
  it('extractRoleMentions returns role slugs', () => {
    const tokens = parseMentions('@pmo and @qa please', ctx);
    expect(extractRoleMentions(tokens).sort()).toEqual([
      'pmo_advisor',
      'qa_reviewer',
    ]);
  });

  it('extractUserIds returns participant IDs', () => {
    const tokens = parseMentions('@alice @bob', ctx);
    expect(extractUserIds(tokens).sort()).toEqual([ALICE, BOB].sort());
  });
});
