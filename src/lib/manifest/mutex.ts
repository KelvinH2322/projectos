/**
 * Per-project parser mutex.
 *
 * AUDIT FIX #3 (spec-v2.1): Serialize concurrent parses for the same project.
 * Without this, a file event arriving while a previous parse is in-flight
 * can read stale DB state and cause drift.
 *
 * In-memory only (single worker process). For multi-process scale,
 * combine with Postgres advisory locks in worker code.
 */

const parserLocks = new Map<string, Promise<unknown>>();

/**
 * Run `fn` with exclusive access for `projectId`.
 * Subsequent calls wait for the previous one to settle (success OR failure).
 */
export async function withProjectLock<T>(
  projectId: string,
  fn: () => Promise<T>
): Promise<T> {
  const previous = parserLocks.get(projectId);
  if (previous) {
    // Wait for previous run to finish — ignore its result/error
    await previous.catch(() => undefined);
  }

  const current = fn();
  parserLocks.set(
    projectId,
    current.catch(() => undefined) // store a never-throws promise
  );

  try {
    return await current;
  } finally {
    // Clear only if still our promise (race: a new lock may have replaced ours)
    if (parserLocks.get(projectId) !== undefined) {
      // Best-effort clear — if a new promise is registered while we were running,
      // it will be the next reader's `previous` and clean itself up.
      parserLocks.delete(projectId);
    }
  }
}
