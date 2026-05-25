/**
 * SettingsStore Provider — Vòng 2 Tuần 9
 *
 * Returns the appropriate SettingsStore implementation:
 * - USE_DB=true + DATABASE_URL → DrizzleSettingsStore (future, Tuần 10+)
 * - Otherwise → InMemorySettingsStore (demo-seeded)
 *
 * Singleton via globalThis.
 */

import type { SettingsStore } from './store';

declare global {
  // eslint-disable-next-line no-var
  var __projectos_settings_provider: SettingsStore | undefined;
}

/**
 * Get the SettingsStore singleton.
 * Currently always returns InMemory. Drizzle implementation deferred to Tuần 10+.
 */
export function getSettingsStoreProvider(): SettingsStore {
  if (globalThis.__projectos_settings_provider) {
    return globalThis.__projectos_settings_provider;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getSettingsStore } = require('./demo-seed');
  const store: SettingsStore = getSettingsStore();

  globalThis.__projectos_settings_provider = store;
  return store;
}
