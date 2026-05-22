import { describe, it, expect } from 'vitest';
import {
  parseSlashCommands,
  stripSlashCommands,
} from '@/lib/messages/slash-commands';

describe('parseSlashCommands', () => {
  it('returns [] for plain text', () => {
    expect(parseSlashCommands('hello world')).toEqual([]);
  });

  it('parses /adr <number>', () => {
    const r = parseSlashCommands('see /adr 12 for context');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ kind: 'adr', number: 12 });
  });

  it('parses /adr ADR-12', () => {
    const r = parseSlashCommands('see /adr ADR-12 for context');
    expect(r[0]).toMatchObject({ kind: 'adr', number: 12 });
  });

  it('parses /task VPC-042', () => {
    const r = parseSlashCommands('working on /task VPC-042 now');
    expect(r[0]).toMatchObject({ kind: 'task', taskKey: 'VPC-042' });
  });

  it('parses /violation V-789', () => {
    const r = parseSlashCommands('related to /violation V-789');
    expect(r[0]).toMatchObject({ kind: 'violation', violationKey: 'V-789' });
  });

  it('parses /violation V789 (no dash)', () => {
    const r = parseSlashCommands('see /violation V789');
    expect(r[0]).toMatchObject({ kind: 'violation', violationKey: 'V789' });
  });

  it('parses /kpi metric_name', () => {
    const r = parseSlashCommands('check /kpi test_coverage today');
    expect(r[0]).toMatchObject({ kind: 'kpi', metricName: 'test_coverage' });
  });

  it('parses multiple commands in one message', () => {
    const r = parseSlashCommands('see /adr 12 and /task VPC-1 and /kpi latency_p99');
    expect(r).toHaveLength(3);
    expect(r.map((x) => x.kind).sort()).toEqual(['adr', 'kpi', 'task']);
  });

  it('does not parse inline (mid-word) slashes', () => {
    expect(parseSlashCommands('foo/adr 12')).toEqual([]);
  });
});

describe('stripSlashCommands', () => {
  it('removes /adr and collapses whitespace', () => {
    expect(stripSlashCommands('see /adr 12 for context')).toBe(
      'see for context'
    );
  });

  it('removes multiple commands', () => {
    expect(
      stripSlashCommands('see /adr 12 and /task VPC-1 also /kpi cov')
    ).toBe('see and also');
  });

  it('preserves text without commands', () => {
    expect(stripSlashCommands('hello world')).toBe('hello world');
  });
});
