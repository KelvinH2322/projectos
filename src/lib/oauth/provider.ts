/**
 * OAuth store provider — singleton, same pattern as project/settings providers.
 *
 * Always returns InMemoryOAuthStore for now.
 * When USE_DB=true, will switch to DrizzleOAuthStore (future).
 */

import { InMemoryOAuthStore, type OAuthStore } from './store';

declare global {
  // eslint-disable-next-line no-var
  var __projectos_oauth_store: OAuthStore | undefined;
}

export function getOAuthStore(): OAuthStore {
  if (!globalThis.__projectos_oauth_store) {
    globalThis.__projectos_oauth_store = new InMemoryOAuthStore();
  }
  return globalThis.__projectos_oauth_store;
}
