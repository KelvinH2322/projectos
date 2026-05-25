/**
 * MessageStore singleton provider.
 *
 * Same globalThis pattern as OAuth store — survives HMR in dev mode.
 * Future: switch to Drizzle-backed store when USE_DB=true.
 */

import { InMemoryMessageStore, type MessageStore } from './store';

const globalForMessages = globalThis as unknown as {
  __projectos_messageStore?: MessageStore;
};

export function getMessageStore(): MessageStore {
  if (!globalForMessages.__projectos_messageStore) {
    globalForMessages.__projectos_messageStore = new InMemoryMessageStore();
  }
  return globalForMessages.__projectos_messageStore;
}
