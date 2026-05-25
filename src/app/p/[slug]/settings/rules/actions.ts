'use server';

import { revalidatePath } from 'next/cache';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';

export async function updateRuleAction(
  slug: string,
  ruleId: 'phase_gate' | 'wip_limit' | 'decision_latency' | 'output_activity' | 'lead_measure',
  formData: FormData
) {
  const store = getSettingsStore();
  const config: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key === 'enabled' || key === 'ruleId') continue;
    const numVal = Number(value);
    config[key] = Number.isFinite(numVal) && String(numVal) === String(value) ? numVal : value;
  }
  const enabled = formData.get('enabled') === 'on';

  await store.updateRuleConfig(DEMO_SETTINGS_PROJECT_ID, ruleId, config, enabled);
  revalidatePath(`/p/${slug}/settings/rules`);
}
