import { describe, it, expect } from 'vitest';
import { wipLimitRule } from '@/lib/governance/rules/wip-limit';
import {
  buildContext,
  makeTask,
  makeParticipant,
} from './test-helpers';

describe('wipLimitRule', () => {
  it('returns no violations when there are no participants', async () => {
    const ctx = buildContext();
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('passes when participant under default limit (3)', async () => {
    const ctx = buildContext({
      participants: [makeParticipant({ id: 'u1', displayName: 'Alice' })],
      tasks: [
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' }),
      ],
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('flags violation when over default limit (3)', async () => {
    const ctx = buildContext({
      participants: [makeParticipant({ id: 'u1', displayName: 'Alice' })],
      tasks: [
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' }),
      ],
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].context.count).toBe(5);
    expect(result.violations[0].context.limit).toBe(3);
    expect(result.violations[0].context.overflow).toBe(2);
  });

  it('respects per-role limit', async () => {
    const ctx = buildContext({
      manifest: {
        governance: {
          wip_limits: { default: 3, by_role: { admin: 5 } },
        },
      },
      participants: [
        makeParticipant({ id: 'u1', displayName: 'Founder', roles: ['admin'] }),
      ],
      tasks: Array(5).fill(0).map(() =>
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' })
      ),
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('respects per-participant override', async () => {
    const ctx = buildContext({
      manifest: {
        governance: {
          wip_limits: { default: 3, by_participant: { Alice: 10 } },
        },
      },
      participants: [makeParticipant({ id: 'u1', displayName: 'Alice' })],
      tasks: Array(8).fill(0).map(() =>
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' })
      ),
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('most-restrictive role wins when participant has multiple roles', async () => {
    const ctx = buildContext({
      manifest: {
        governance: {
          wip_limits: {
            default: 3,
            by_role: { admin: 5, pmo_advisor: 1 },
          },
        },
      },
      participants: [
        makeParticipant({
          id: 'u1',
          displayName: 'Mixed',
          roles: ['admin', 'pmo_advisor'],
        }),
      ],
      tasks: Array(2).fill(0).map(() =>
        makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' })
      ),
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].context.limit).toBe(1);
  });

  it('flags critical severity when WIP > 2x limit', async () => {
    const ctx = buildContext({
      participants: [makeParticipant({ id: 'u1' })],
      tasks: Array(10)
        .fill(0)
        .map(() =>
          makeTask({ assigneeParticipantId: 'u1', status: 'in_progress' })
        ),
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations[0].severity).toBe('critical');
  });

  it('does not flag tasks in other statuses', async () => {
    const ctx = buildContext({
      participants: [makeParticipant({ id: 'u1' })],
      tasks: [
        makeTask({ assigneeParticipantId: 'u1', status: 'todo' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'todo' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'todo' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'todo' }),
        makeTask({ assigneeParticipantId: 'u1', status: 'done' }),
      ],
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations).toHaveLength(0);
  });

  it('uses unique key per participant for dedup', async () => {
    const ctx = buildContext({
      participants: [makeParticipant({ id: 'special-id' })],
      tasks: Array(5)
        .fill(0)
        .map(() =>
          makeTask({ assigneeParticipantId: 'special-id', status: 'in_progress' })
        ),
    });
    const result = await wipLimitRule.evaluate(ctx);
    expect(result.violations[0].key).toBe('wip_limit:special-id');
  });
});
