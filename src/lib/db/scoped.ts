/**
 * Scoped database helpers — enforce RLS via Postgres session variables.
 *
 * Pattern (from spec-v2 §05):
 *   - dbForUser(userId) for human contexts (Web UI session)
 *   - dbForAgent(participantId) for agent contexts (MCP tool calls)
 *
 * Without one of these wrappers, RLS returns 0 rows for tenant tables.
 * This is enforced by an integration test (see tests/db/rls.test.ts).
 */

import { sql } from 'drizzle-orm';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import type {
  PostgresJsQueryResultHKT,
} from 'drizzle-orm/postgres-js';
import type { ExtractTablesWithRelations } from 'drizzle-orm';
import { db } from './index';
import * as schema from './schema';

// Transaction object passed to db.transaction((tx) => ...)
export type Tx = PgTransaction<
  PostgresJsQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

/**
 * Run a function with `app.current_user_id` set in the Postgres session.
 * Use for all queries triggered by an authenticated human (NextAuth user).
 *
 * RLS policies filter rows based on workspace membership.
 *
 * Example:
 *   const projects = await dbForUser(session.user.id, (tx) =>
 *     tx.query.projects.findMany()
 *   );
 */
export async function dbForUser<T>(
  userId: string,
  fn: (tx: Tx) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.current_user_id', ${userId}, true)`
    );
    return fn(tx);
  });
}

/**
 * Run a function with `app.current_participant_id` set.
 * Use for queries from authenticated MCP agents (API key resolved to participant.id).
 *
 * RLS policies filter rows based on project_members where this participant is included.
 *
 * Example:
 *   const violations = await dbForAgent(participant.id, (tx) =>
 *     tx.query.violations.findMany({ where: ... })
 *   );
 */
export async function dbForAgent<T>(
  participantId: string,
  fn: (tx: Tx) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.current_participant_id', ${participantId}, true)`
    );
    return fn(tx);
  });
}

/**
 * Escape hatch: run with NO RLS context (returns 0 rows for all tenant tables).
 * Useful for verifying RLS is working (use in tests).
 */
export async function dbAsAnonymous<T>(
  fn: (tx: Tx) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    // Clear any inherited session vars
    await tx.execute(sql`SELECT set_config('app.current_user_id', '', true)`);
    await tx.execute(
      sql`SELECT set_config('app.current_participant_id', '', true)`
    );
    return fn(tx);
  });
}

/**
 * System / service-role queries that need to BYPASS RLS.
 * Use ONLY for: file watcher → DB sync, governance engine, audit log writes.
 * NEVER use in user-facing code paths.
 *
 * Postgres role used by service must have BYPASSRLS privilege.
 */
export async function dbAsService<T>(
  fn: (tx: Tx) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    // No session vars set. With BYPASSRLS role, RLS skipped entirely.
    return fn(tx);
  });
}
