import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryMessageStore } from '@/lib/messages/store';

const PROJ = '01234567-89ab-4cde-9012-3456789abcde';
const AUTHOR = '11111111-2222-4333-8444-555555555555';

describe('InMemoryMessageStore — channels', () => {
  let store: InMemoryMessageStore;
  beforeEach(() => {
    store = new InMemoryMessageStore();
  });

  it('creates a channel', async () => {
    const ch = await store.createChannel({
      projectId: PROJ,
      name: 'general',
    });
    expect(ch.name).toBe('general');
    expect(ch.type).toBe('discussion');
    expect(ch.projectId).toBe(PROJ);
  });

  it('rejects duplicate channel name in same project', async () => {
    await store.createChannel({ projectId: PROJ, name: 'general' });
    await expect(
      store.createChannel({ projectId: PROJ, name: 'general' })
    ).rejects.toThrow(/already exists/i);
  });

  it('allows same name in different projects', async () => {
    await store.createChannel({ projectId: PROJ, name: 'general' });
    const other = await store.createChannel({
      projectId: 'aaaaaaaa-bbbb-4ccc-9ddd-eeeeeeeeeeee',
      name: 'general',
    });
    expect(other.projectId).not.toBe(PROJ);
  });

  it('listChannels returns project-scoped + sorted', async () => {
    await store.createChannel({ projectId: PROJ, name: 'zoo' });
    await store.createChannel({ projectId: PROJ, name: 'alpha' });
    await store.createChannel({ projectId: PROJ, name: 'middle' });
    const list = await store.listChannels(PROJ);
    expect(list.map((c) => c.name)).toEqual(['alpha', 'middle', 'zoo']);
  });
});

describe('InMemoryMessageStore — messages', () => {
  let store: InMemoryMessageStore;
  let channelId: string;
  beforeEach(async () => {
    store = new InMemoryMessageStore();
    const ch = await store.createChannel({ projectId: PROJ, name: 'general' });
    channelId = ch.id;
  });

  it('posts a top-level message', async () => {
    const msg = await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'hello',
    });
    expect(msg.content).toBe('hello');
    expect(msg.parentId).toBe(null);
    expect(msg.threadCount).toBe(0);
  });

  it('lists messages in chronological order', async () => {
    await store.postMessage({ channelId, authorId: AUTHOR, content: '1' });
    await store.postMessage({ channelId, authorId: AUTHOR, content: '2' });
    await store.postMessage({ channelId, authorId: AUTHOR, content: '3' });
    const list = await store.listMessages({ channelId });
    expect(list.map((m) => m.content)).toEqual(['1', '2', '3']);
  });

  it('only returns top-level messages by default', async () => {
    const parent = await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'parent',
    });
    await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'reply',
      parentId: parent.id,
    });
    const list = await store.listMessages({ channelId });
    expect(list).toHaveLength(1);
    expect(list[0].content).toBe('parent');
  });

  it('increments threadCount on reply', async () => {
    const parent = await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'parent',
    });
    await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'r1',
      parentId: parent.id,
    });
    await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'r2',
      parentId: parent.id,
    });
    const list = await store.listMessages({ channelId });
    expect(list[0].threadCount).toBe(2);
  });

  it('getThread returns replies sorted by time', async () => {
    const parent = await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'parent',
    });
    await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'reply 1',
      parentId: parent.id,
    });
    await store.postMessage({
      channelId,
      authorId: AUTHOR,
      content: 'reply 2',
      parentId: parent.id,
    });
    const thread = await store.getThread(parent.id);
    expect(thread).toHaveLength(2);
    expect(thread[0].content).toBe('reply 1');
  });

  it('rejects message to unknown channel', async () => {
    await expect(
      store.postMessage({
        channelId: 'aaaaaaaa-bbbb-4ccc-9ddd-eeeeeeeeeeee',
        authorId: AUTHOR,
        content: 'x',
      })
    ).rejects.toThrow(/not found/i);
  });

  it('rejects reply to unknown parent', async () => {
    await expect(
      store.postMessage({
        channelId,
        authorId: AUTHOR,
        content: 'reply',
        parentId: 'aaaaaaaa-bbbb-4ccc-9ddd-eeeeeeeeeeee',
      })
    ).rejects.toThrow(/parent/i);
  });
});
