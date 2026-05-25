/**
 * MarketplaceStore singleton provider.
 *
 * Initializes with seed data on first access.
 */

import { InMemoryMarketplaceStore, type MarketplaceStore } from './store';
import { seedMarketplace } from './seed';

const globalForMarketplace = globalThis as unknown as {
  __projectos_marketplaceStore?: MarketplaceStore;
};

export function getMarketplaceStore(): MarketplaceStore {
  if (!globalForMarketplace.__projectos_marketplaceStore) {
    const store = new InMemoryMarketplaceStore();
    seedMarketplace(store);
    globalForMarketplace.__projectos_marketplaceStore = store;
  }
  return globalForMarketplace.__projectos_marketplaceStore;
}
