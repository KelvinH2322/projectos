'use server';

import { revalidatePath } from 'next/cache';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';

export async function createAgentAction(
  slug: string,
  formData: FormData
): Promise<{ rawApiKey: string; agentSlug: string; agentDisplay: string }> {
  const store = getSettingsStore();
  const displayName = String(formData.get('displayName') ?? '').trim();
  const slugVal = String(formData.get('slug') ?? '').trim();
  const vendor = String(formData.get('vendor') ?? 'anthropic').trim();
  const roles = String(formData.get('roles') ?? '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  const primaries = String(formData.get('primary_for') ?? '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);

  if (!displayName || !slugVal || roles.length === 0) {
    throw new Error('Missing required fields');
  }

  const { agent, rawApiKey } = await store.createAgent(DEMO_SETTINGS_PROJECT_ID, {
    slug: slugVal,
    displayName,
    vendor,
    roles,
    rolePrimaryFor: primaries,
  });

  revalidatePath(`/p/${slug}/settings/agents`);
  return {
    rawApiKey,
    agentSlug: agent.slug,
    agentDisplay: agent.displayName,
  };
}

export async function rotateAgentKeyAction(
  slug: string,
  agentId: string
): Promise<{ rawApiKey: string }> {
  const store = getSettingsStore();
  const { rawApiKey } = await store.rotateAgentKey(
    DEMO_SETTINGS_PROJECT_ID,
    agentId
  );
  revalidatePath(`/p/${slug}/settings/agents`);
  return { rawApiKey };
}

export async function revokeAgentAction(slug: string, agentId: string) {
  const store = getSettingsStore();
  await store.revokeAgent(DEMO_SETTINGS_PROJECT_ID, agentId);
  revalidatePath(`/p/${slug}/settings/agents`);
}
