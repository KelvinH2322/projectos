import { describe, it, expect } from 'vitest';
import { evaluateProject } from '@/lib/governance/runner';
import { reconcileViolations } from '@/lib/governance/reconciler';
import type {
  ReconcilerAdapter,
  StoredViolation,
} from '@/lib/governance/reconciler';
import type { Violation } from '@/lib/governance/types';
import {
  buildContext,
  makePhase,
  makeTask,
  makeDecision,
  makeParticipant,
} from './test-helpers';

const NOW = new Date('2026-05-22T12:00:00Z');
const OLD = new Date('2025-01-01T00:00:00Z');

/** In-memory adapter for unit testing */
function memAdapter(initial: StoredViolation[] = []) {
  const store = new Map<string, StoredViolation>();
  for (const v of initial) store.set(v.id, { ...v });
  let nextId = 1;
  const adapter: ReconcilerAdapter = {
    async getActive(_projectId, ruleId) {
      return [...store.values()].filter(
        (s) => s.ruleId === ruleId && s.status !== 'resolved'
      );
    },
    async create(_projectId, ruleId, v) {
      const id = `vio-${nextId++}`;
      store.set(id, {
        id,
        ruleId,
        violationKey: v.key,
        severity: v.severity,
        status: 'active',
      });
      return id;
    },
    async touch(id, severity) {
      const s = store.get(id);
      if (s) s.severity = severity;
    },
    async resolve(id) {
      const s = store.get(id);
      if (s) s.status = 'resolved';
    },
  };
  return { adapter, store };
}

describe('evaluateProject (runner)', () => {
  it('runs all 5 rules and aggregates results', async () => {
    const ctx = buildContext({ now: NOW, projectCreatedAt: OLD });
    const result = await evaluateProject(ctx);
    expect(result.ruleResults).toHaveLength(5);
    expect(result.errors).toHaveLength(0);
    expect(result.ruleResults.map((r) => r.ruleId).sort()).toEqual([
      'decision_latency',
      'lead_measure',
      'output_activity',
      'phase_gate',
      'wip_limit',
    ]);
  });

  it('does not fail when one rule errors — others still run', async () => {
    const ctx = buildContext({ now: NOW, projectCreatedAt: OLD });
    // Override getPhases to throw — affects phase_gate + lead_measure
    const broken = {
      ...ctx,
      async getPhases() {
        throw new Error('DB down');
      },
    };
    const result = await evaluateProject(broken as never);
    expect(result.errors.length).toBeGreaterThan(0);
    // Some rules don't depend on phases → should still succeed
    const succeeded = result.ruleResults.map((r) => r.ruleId);
    expect(succeeded).toContain('wip_limit');
    expect(succeeded).toContain('decision_latency');
  });

  it('integrates with reconciler adapter when provided', async () => {
    const ctx = buildContext({
      now: NOW,
      projectCreatedAt: OLD,
      participants: [makeParticipant({ id: 'u1' })],
      tasks: Array(5).fill(0).map(() =>
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' })
      ),
    });
    const { adapter, store } = memAdapter();
    const result = await evaluateProject(ctx, adapter);

    const wipRecon = result.reconciliations.find(
      (r) => r.ruleId === 'wip_limit'
    );
    expect(wipRecon?.created.length).toBe(1);
    expect(store.size).toBe(1);
  });
});

describe('reconcileViolations', () => {
  const SAMPLE: Violation = {
    key: 'wip_limit:u1',
    severity: 'warning',
    target: { type: 'participant', id: 'u1' },
    message: 'WIP exceeded',
    context: {},
  };

  it('creates NEW when stored is empty', async () => {
    const { adapter } = memAdapter();
    const summary = await reconcileViolations('p1', 'wip_limit', [SAMPLE], adapter);
    expect(summary.created).toHaveLength(1);
    expect(summary.touched).toHaveLength(0);
    expect(summary.resolved).toHaveLength(0);
  });

  it('TOUCHES existing (same key) on repeat evaluation', async () => {
    const { adapter, store } = memAdapter([
      {
        id: 'vio-old',
        ruleId: 'wip_limit',
        violationKey: 'wip_limit:u1',
        severity: 'warning',
        status: 'active',
      },
    ]);
    const summary = await reconcileViolations('p1', 'wip_limit', [SAMPLE], adapter);
    expect(summary.created).toHaveLength(0);
    expect(summary.touched).toEqual(['vio-old']);
    expect(store.size).toBe(1); // no duplicate
  });

  it('RESOLVES stored when not in current snapshot', async () => {
    const { adapter, store } = memAdapter([
      {
        id: 'vio-stale',
        ruleId: 'wip_limit',
        violationKey: 'wip_limit:u-gone',
        severity: 'warning',
        status: 'active',
      },
    ]);
    const summary = await reconcileViolations('p1', 'wip_limit', [], adapter);
    expect(summary.resolved).toEqual(['vio-stale']);
    expect(store.get('vio-stale')?.status).toBe('resolved');
  });

  it('handles mixed: new + touched + resolved in one call', async () => {
    const { adapter } = memAdapter([
      {
        id: 'vio-keep',
        ruleId: 'wip_limit',
        violationKey: 'wip_limit:u1',
        severity: 'warning',
        status: 'active',
      },
      {
        id: 'vio-gone',
        ruleId: 'wip_limit',
        violationKey: 'wip_limit:u-old',
        severity: 'warning',
        status: 'active',
      },
    ]);
    const current: Violation[] = [
      SAMPLE, // matches u1 → touched
      { ...SAMPLE, key: 'wip_limit:u2', target: { type: 'participant', id: 'u2' } },
    ];
    const summary = await reconcileViolations('p1', 'wip_limit', current, adapter);
    expect(summary.created).toHaveLength(1);
    expect(summary.touched).toEqual(['vio-keep']);
    expect(summary.resolved).toEqual(['vio-gone']);
  });

  it('does not re-resolve already-resolved violations', async () => {
    const { adapter, store } = memAdapter([
      {
        id: 'vio-resolved',
        ruleId: 'wip_limit',
        violationKey: 'wip_limit:u1',
        severity: 'warning',
        status: 'resolved',
      },
    ]);
    const summary = await reconcileViolations('p1', 'wip_limit', [], adapter);
    // store.getActive excludes resolved → nothing to touch
    expect(summary.resolved).toHaveLength(0);
    expect(store.get('vio-resolved')?.status).toBe('resolved');
  });
});
