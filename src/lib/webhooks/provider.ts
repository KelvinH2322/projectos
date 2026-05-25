/**
 * WebhookStore singleton provider.
 *
 * Same globalThis pattern as OAuth/Message stores.
 */

import { InMemoryWebhookStore, type WebhookStore } from './store';

const globalForWebhooks = globalThis as unknown as {
  __projectos_webhookStore?: WebhookStore;
};

export function getWebhookStore(): WebhookStore {
  if (!globalForWebhooks.__projectos_webhookStore) {
    globalForWebhooks.__projectos_webhookStore = new InMemoryWebhookStore();
  }
  return globalForWebhooks.__projectos_webhookStore;
}
