/**
 * ProjectStore Provider — Vòng 2 Tuần 9
 *
 * Returns the appropriate ProjectStore implementation:
 * - USE_DB=true + DATABASE_URL set → DrizzleProjectStore (Postgres)
 * - Otherwise → InMemoryProjectStore (demo-seeded)
 *
 * Singleton via globalThis for cross-request persistence.
 */

import { hasDb, getDb } from '@/lib/db';
import type { ProjectStore } from './store';

declare global {
  // eslint-disable-next-line no-var
  var __projectos_store_provider: ProjectStore | undefined;
}

function useDb(): boolean {
  return process.env.USE_DB === 'true' && hasDb();
}

/**
 * Get the ProjectStore singleton.
 * In DB mode, creates DrizzleProjectStore.
 * In dev mode, returns InMemoryProjectStore from demo-seed.
 */
export function getProjectStoreProvider(): ProjectStore {
  if (globalThis.__projectos_store_provider) {
    return globalThis.__projectos_store_provider;
  }

  let store: ProjectStore;

  if (useDb()) {
    // Dynamic import to avoid pulling Drizzle deps when not needed
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DrizzleProjectStore } = require('./drizzle-store');
    store = new DrizzleProjectStore(getDb());
  } else {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getProjectStore } = require('./demo-seed');
    store = getProjectStore();
  }

  globalThis.__projectos_store_provider = store;
  return store;
}
