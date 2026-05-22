/**
 * MCP Notification Publisher (Vòng 1A V1 — in-memory only)
 *
 * Source: docs/spec-v2/02-MCP-SERVER-CONTRACT.md §7 (audit-fix v2.1)
 *
 * Implements:
 *   - Per-session monotonic sequence numbers
 *   - Idempotency-key deduplication within 60s window
 *   - In-memory replay buffer (last 1000 events per session)
 *
 * V1B will swap in-memory Map for Redis (multi-instance scaling).
 * Public API unchanged across versions.
 */

export interface NotificationInput {
  /** Stable key per logical event. Same event = same key. */
  idempotencyKey: string;
  /** Project this notification belongs to. */
  projectId: string;
  /** JSON-RPC method, e.g., 'notifications/resources/updated' */
  method: string;
  /** Method-specific params (uri, payload, etc.) */
  params: Record<string, unknown>;
}

export interface NotificationEnvelope {
  jsonrpc: '2.0';
  method: string;
  params: Record<string, unknown> & {
    _meta: {
      seq: number;
      timestamp: string;
      idempotency_key: string;
      project_id: string;
    };
  };
}

export interface PublishResult {
  /** True if published; false if deduped. */
  delivered: boolean;
  envelope?: NotificationEnvelope;
  reason?: 'duplicate' | 'success';
}

const DEDUP_WINDOW_MS = 60_000;
const MAX_BUFFER_PER_SESSION = 1000;

/**
 * Per-session state. In production, replace with Redis (per-session key).
 */
interface SessionState {
  seq: number;
  recentKeys: Map<string, number>; // key → first-seen timestamp
  buffer: NotificationEnvelope[];
}

export class NotificationPublisher {
  private sessions = new Map<string, SessionState>();
  /** clock injection allows deterministic testing */
  private now: () => number;

  constructor(opts: { now?: () => number } = {}) {
    this.now = opts.now ?? (() => Date.now());
  }

  /**
   * Publish a notification to the given session. Returns whether it was
   * delivered (or deduped).
   *
   * Side effects: increments seq counter, records into replay buffer.
   */
  publish(sessionId: string, input: NotificationInput): PublishResult {
    const session = this.ensureSession(sessionId);
    const ts = this.now();

    // ── Garbage-collect old dedup entries ──
    this.gcRecentKeys(session, ts);

    // ── Dedup check ──
    if (session.recentKeys.has(input.idempotencyKey)) {
      return { delivered: false, reason: 'duplicate' };
    }
    session.recentKeys.set(input.idempotencyKey, ts);

    // ── Build envelope ──
    const seq = ++session.seq;
    const envelope: NotificationEnvelope = {
      jsonrpc: '2.0',
      method: input.method,
      params: {
        ...input.params,
        _meta: {
          seq,
          timestamp: new Date(ts).toISOString(),
          idempotency_key: input.idempotencyKey,
          project_id: input.projectId,
        },
      },
    };

    // ── Add to replay buffer (cap at MAX_BUFFER_PER_SESSION) ──
    session.buffer.push(envelope);
    if (session.buffer.length > MAX_BUFFER_PER_SESSION) {
      session.buffer.shift();
    }

    return { delivered: true, envelope, reason: 'success' };
  }

  /**
   * Replay notifications from a given seq number forward.
   * Used when a client reconnects with a known lastSeenSeq.
   */
  replay(sessionId: string, sinceSeq: number): NotificationEnvelope[] {
    const session = this.sessions.get(sessionId);
    if (!session) return [];
    return session.buffer.filter((e) => e.params._meta.seq > sinceSeq);
  }

  /** Returns the current seq for a session (for debugging / tests). */
  getCurrentSeq(sessionId: string): number {
    return this.sessions.get(sessionId)?.seq ?? 0;
  }

  /** Drops session state (e.g., when MCP client disconnects). */
  forgetSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  private ensureSession(sessionId: string): SessionState {
    let s = this.sessions.get(sessionId);
    if (!s) {
      s = { seq: 0, recentKeys: new Map(), buffer: [] };
      this.sessions.set(sessionId, s);
    }
    return s;
  }

  private gcRecentKeys(session: SessionState, ts: number): void {
    const cutoff = ts - DEDUP_WINDOW_MS;
    for (const [key, seen] of session.recentKeys) {
      if (seen < cutoff) {
        session.recentKeys.delete(key);
      }
    }
  }
}

/** Default singleton — production code uses this. */
export const defaultPublisher = new NotificationPublisher();
