/**
 * Database client (Drizzle ORM + postgres-js)
 *
 * Lazy initialization: the DB connection is created on first access,
 * NOT at import time. This allows the app to boot in InMemory mode
 * when DATABASE_URL is not set (development without Postgres).
 *
 * Usage:
 *   import { getDb, hasDb } from '@/lib/db';
 *   if (hasDb()) {
 *     const db = getDb();
 *     const users = await db.query.users.findMany();
 *   }
 *
 * Legacy compat (throws if no DATABASE_URL):
 *   import { db } from '@/lib/db';
 */

import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

type DB = PostgresJsDatabase<typeof schema>;

// Lazy singleton via globalThis (survives HMR)
const globalForDb = globalThis as unknown as {
  __projectos_db: DB | undefined;
  __projectos_db_client: ReturnType<typeof postgres> | undefined;
};

/**
 * Check if DATABASE_URL is configured (DB mode available).
 */
export function hasDb(): boolean {
  return !!process.env.DATABASE_URL;
}

/**
 * Get the Drizzle DB instance. Throws if DATABASE_URL is not set.
 * Connection is created lazily on first call.
 */
export function getDb(): DB {
  if (globalForDb.__projectos_db) {
    return globalForDb.__projectos_db;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not set. Use hasDb() to check before calling getDb(), ' +
      'or set DATABASE_URL to enable Postgres mode.'
    );
  }

  const client =
    globalForDb.__projectos_db_client ??
    postgres(connectionString, {
      max: 10,
      idle_timeout: 20,
    });

  if (process.env.NODE_ENV !== 'production') {
    globalForDb.__projectos_db_client = client;
  }

  const db = drizzle(client, { schema });
  globalForDb.__projectos_db = db;
  return db;
}

/**
 * Legacy compat: `db` getter that throws if DATABASE_URL is not set.
 * Prefer `getDb()` + `hasDb()` for new code.
 */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop, receiver) {
    const real = getDb();
    const value = Reflect.get(real, prop, receiver);
    return typeof value === 'function' ? value.bind(real) : value;
  },
});

export { schema };
export type { DB };
