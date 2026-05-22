import { describe, it, expect } from 'vitest';
import {
  NotificationPublisher,
  type NotificationInput,
} from '@/lib/realtime/publisher';

function makeInput(
  partial: Partial<NotificationInput> = {}
): NotificationInput {
  return {
    idempotencyKey: 'violation:V-1',
    projectId: 'p1',
    method: 'notifications/resources/updated',
    params: { uri: 'projectos://projects/p1/violations' },
    ...partial,
  };
}

describe('NotificationPublisher', () => {
  it('publishes a new notification', () => {
    const pub = new NotificationPublisher();
    const r = pub.publish('s1', makeInput());
    expect(r.delivered).toBe(true);
    expect(r.envelope?.params._meta.seq).toBe(1);
    expect(r.envelope?.params._meta.idempotency_key).toBe('violation:V-1');
    expect(r.envelope?.params._meta.project_id).toBe('p1');
    expect(r.envelope?.jsonrpc).toBe('2.0');
  });

  it('dedups same idempotency_key within window', () => {
    const pub = new NotificationPublisher();
    pub.publish('s1', makeInput());
    const r2 = pub.publish('s1', makeInput());
    expect(r2.delivered).toBe(false);
    expect(r2.reason).toBe('duplicate');
  });

  it('dedups 10 identical fires → 1 delivery', () => {
    const pub = new NotificationPublisher();
    let delivered = 0;
    for (let i = 0; i < 10; i++) {
      if (pub.publish('s1', makeInput()).delivered) delivered++;
    }
    expect(delivered).toBe(1);
  });

  it('publishes different idempotency_keys separately', () => {
    const pub = new NotificationPublisher();
    const r1 = pub.publish('s1', makeInput({ idempotencyKey: 'violation:V-1' }));
    const r2 = pub.publish('s1', makeInput({ idempotencyKey: 'violation:V-2' }));
    expect(r1.delivered).toBe(true);
    expect(r2.delivered).toBe(true);
    expect(r1.envelope?.params._meta.seq).toBe(1);
    expect(r2.envelope?.params._meta.seq).toBe(2);
  });

  it('seq is monotonic and unique per session', () => {
    const pub = new NotificationPublisher();
    const seqs: number[] = [];
    for (let i = 0; i < 5; i++) {
      const r = pub.publish('s1', makeInput({ idempotencyKey: `evt:${i}` }));
      seqs.push(r.envelope!.params._meta.seq);
    }
    expect(seqs).toEqual([1, 2, 3, 4, 5]);
  });

  it('different sessions have independent seq', () => {
    const pub = new NotificationPublisher();
    pub.publish('s1', makeInput({ idempotencyKey: 'e1' }));
    pub.publish('s1', makeInput({ idempotencyKey: 'e2' }));
    const r3 = pub.publish('s2', makeInput({ idempotencyKey: 'e1' }));
    expect(r3.envelope?.params._meta.seq).toBe(1);
  });

  it('dedup window expires after 60s — re-publish allowed after', () => {
    let nowMs = 0;
    const pub = new NotificationPublisher({ now: () => nowMs });
    pub.publish('s1', makeInput());
    expect(pub.publish('s1', makeInput()).delivered).toBe(false);
    nowMs += 61_000;
    const r3 = pub.publish('s1', makeInput());
    expect(r3.delivered).toBe(true);
    // seq continues to grow
    expect(r3.envelope?.params._meta.seq).toBe(2);
  });

  it('replay returns events after sinceSeq', () => {
    const pub = new NotificationPublisher();
    pub.publish('s1', makeInput({ idempotencyKey: 'e1' }));
    pub.publish('s1', makeInput({ idempotencyKey: 'e2' }));
    pub.publish('s1', makeInput({ idempotencyKey: 'e3' }));
    const replayed = pub.replay('s1', 1);
    expect(replayed).toHaveLength(2);
    expect(replayed.map((r) => r.params._meta.idempotency_key)).toEqual([
      'e2',
      'e3',
    ]);
  });

  it('replay returns [] for unknown session', () => {
    const pub = new NotificationPublisher();
    expect(pub.replay('unknown', 0)).toHaveLength(0);
  });

  it('replay buffer caps at 1000 entries', () => {
    const pub = new NotificationPublisher();
    for (let i = 0; i < 1100; i++) {
      pub.publish('s1', makeInput({ idempotencyKey: `e${i}` }));
    }
    const replayed = pub.replay('s1', 0);
    expect(replayed.length).toBeLessThanOrEqual(1000);
  });

  it('forgetSession clears state', () => {
    const pub = new NotificationPublisher();
    pub.publish('s1', makeInput());
    pub.forgetSession('s1');
    // Re-publishing same key should succeed (state was cleared)
    const r = pub.publish('s1', makeInput());
    expect(r.delivered).toBe(true);
    expect(r.envelope?.params._meta.seq).toBe(1);
  });

  it('envelope timestamp is ISO 8601', () => {
    let nowMs = new Date('2026-05-22T12:00:00Z').getTime();
    const pub = new NotificationPublisher({ now: () => nowMs });
    const r = pub.publish('s1', makeInput());
    expect(r.envelope?.params._meta.timestamp).toBe(
      '2026-05-22T12:00:00.000Z'
    );
  });
});
