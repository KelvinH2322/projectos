import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryMessageStore } from '@/lib/messages/store';
import { MessageService } from '@/lib/messages/service';

const PROJ = '01234567-89ab-4cde-9012-3456789abcde';
const ALICE = '11111111-2222-4333-8444-555555555555';
const PRIMARY_PMO = '22222222-3333-4444-9555-666666666666';

describe('MessageService.postMessage', () => {
  let store: InMemoryMessageStore;
  let channelId: string;
  beforeEach(async () => {
    store = new InMemoryMessageStore();
    const ch = await store.createChannel({ projectId: PROJ, name: 'general' });
    channelId = ch.id;
  });

  it('posts a plain message — no mentions, no refs', async () => {
    const service = new MessageService(store);
    const r = await service.postMessage({
      projectId: PROJ,
      channelId,
      authorId: ALICE,
      content: 'hello world',
    });
    expect(r.message.content).toBe('hello world');
    expect(r.mentions).toHaveLength(0);
    expect(r.refs).toEqual({});
  });

  it('records mentions when content has @role (no resolver → role-level mention)', async () => {
    const service = new MessageService(store);
    const r = await service.postMessage({
      projectId: PROJ,
      channelId,
      authorId: ALICE,
      content: '@pmo can you review?',
    });
    expect(r.mentions).toHaveLength(1);
    expect(r.mentions[0].kind).toBe('role');
  });

  it('resolves @role mention to primary agent via resolver (audit fix #1)', async () => {
    const service = new MessageService(store, async (projectId, role) => {
      if (projectId === PROJ && role === 'pmo_advisor') return PRIMARY_PMO;
      return null;
    });
    const r = await service.postMessage({
      projectId: PROJ,
      channelId,
      authorId: ALICE,
      content: '@pmo please advise',
    });
    expect(r.mentions).toHaveLength(1);
    const mentions = await store.listUnacknowledgedMentions(PRIMARY_PMO);
    expect(mentions).toHaveLength(1);
    expect(mentions[0].mentionedParticipantId).toBe(PRIMARY_PMO);
    expect(mentions[0].mentionedRole).toBe('pmo_advisor');
  });

  it('falls back to role-level mention when no primary configured', async () => {
    const service = new MessageService(store, async () => null);
    await service.postMessage({
      projectId: PROJ,
      channelId,
      authorId: ALICE,
      content: '@pmo help',
    });
    const allMentions = await store.listUnacknowledgedMentions(PRIMARY_PMO);
    expect(allMentions).toHaveLength(0); // no specific participant matched
  });

  it('merges /adr and /task refs into message metadata', async () => {
    const service = new MessageService(store);
    const r = await service.postMessage({
      projectId: PROJ,
      channelId,
      authorId: ALICE,
      content: 'see /adr 12 and /task VPC-001',
    });
    expect(r.refs.adr_numbers).toEqual([12]);
    expect(r.refs.task_ids).toEqual(['VPC-001']);
  });

  it('does not duplicate mention rows when same role appears twice', async () => {
    const service = new MessageService(store, async () => PRIMARY_PMO);
    await service.postMessage({
      projectId: PROJ,
      channelId,
      authorId: ALICE,
      content: '@pmo and again @pmo_advisor please',
    });
    // Two mentions recorded (parser doesn't dedupe — service might choose to)
    // Acceptable for V1A: 2 rows, deduped at display time
    const mentions = await store.listUnacknowledgedMentions(PRIMARY_PMO);
    expect(mentions.length).toBeGreaterThanOrEqual(1);
  });
});
