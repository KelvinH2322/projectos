/**
 * Demo data seed for Tuần 4 — gives the Conversation Hub something to render
 * before DB wiring lands in Tuần 5.
 *
 * Singleton in-memory store + service, persistent for the lifetime of the
 * server process. NOT for production.
 */

import { InMemoryMessageStore } from '../store';
import { MessageService, type PrimaryAgentResolver } from '../service';

export const DEMO_PROJECT_ID = '01234567-89ab-4cde-9012-3456789abcde';

// Demo participants
export const DEMO_FOUNDER = {
  id: '11111111-2222-4333-8444-555555555555',
  slug: 'khoa',
  displayName: 'Khoa',
};
export const DEMO_PMO = {
  id: '22222222-3333-4444-9555-666666666666',
  slug: 'pmo_claude',
  displayName: 'PMO Advisor (Claude Desktop)',
};
export const DEMO_QA = {
  id: '33333333-4444-4555-a666-777777777777',
  slug: 'qa_cursor',
  displayName: 'QA Reviewer (Cursor)',
};

export const DEMO_PARTICIPANTS = [DEMO_FOUNDER, DEMO_PMO, DEMO_QA];

// In-process singleton across requests (Next.js dev mode reuses the module)
declare global {
  // eslint-disable-next-line no-var
  var __projectos_demo_store: InMemoryMessageStore | undefined;
}

function getStore(): InMemoryMessageStore {
  if (!globalThis.__projectos_demo_store) {
    globalThis.__projectos_demo_store = new InMemoryMessageStore();
  }
  return globalThis.__projectos_demo_store;
}

const demoPrimaryResolver: PrimaryAgentResolver = async (_p, role) => {
  if (role === 'pmo_advisor') return DEMO_PMO.id;
  if (role === 'qa_reviewer') return DEMO_QA.id;
  return null;
};

export function getDemoStore(): InMemoryMessageStore {
  return getStore();
}

export function getDemoService(): MessageService {
  return new MessageService(getStore(), demoPrimaryResolver);
}

let initialized = false;
export async function ensureDemoSeeded(): Promise<void> {
  if (initialized) return;
  const store = getStore();
  // Avoid re-seed if already present
  const existing = await store.listChannels(DEMO_PROJECT_ID);
  if (existing.length > 0) {
    initialized = true;
    return;
  }

  // Channels
  await store.createChannel({
    projectId: DEMO_PROJECT_ID,
    name: 'general',
    description: 'Project-wide announcements',
  });
  const pmo = await store.createChannel({
    projectId: DEMO_PROJECT_ID,
    name: 'pmo',
    type: 'role',
    associatedRole: 'pmo_advisor',
    description: 'PMO Advisor feed — violations + advice',
  });
  await store.createChannel({
    projectId: DEMO_PROJECT_ID,
    name: 'tech-architecture',
    description: 'System design + RT discussions',
  });
  await store.createChannel({
    projectId: DEMO_PROJECT_ID,
    name: 'decisions',
    description: 'ADR proposals + discussions',
  });

  // Sample messages in #pmo
  const service = new MessageService(store, demoPrimaryResolver);
  await service.postMessage({
    projectId: DEMO_PROJECT_ID,
    channelId: pmo.id,
    authorId: DEMO_PMO.id,
    content:
      '⚠️ WIP Limit violation for Khoa (5/3). Per Lean principle (Toyota Production System), limiting WIP maintains flow throughput.',
  });
  await service.postMessage({
    projectId: DEMO_PROJECT_ID,
    channelId: pmo.id,
    authorId: DEMO_FOUNDER.id,
    content: '@pmo can you propose an ADR for the deferral?',
  });
  await service.postMessage({
    projectId: DEMO_PROJECT_ID,
    channelId: pmo.id,
    authorId: DEMO_PMO.id,
    content: 'Done. /adr 18 proposed. See /violation V-789 for context.',
  });

  initialized = true;
}
