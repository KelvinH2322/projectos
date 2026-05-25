'use server';

import { revalidatePath } from 'next/cache';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { parseManifestString } from '@/lib/manifest/parse';

export interface SaveResult {
  ok: boolean;
  errors?: string[];
}

export async function saveManifestAction(
  slug: string,
  formData: FormData
): Promise<SaveResult> {
  const yaml = String(formData.get('manifest') ?? '');

  // Validate via existing Zod schema
  const parse = parseManifestString(yaml);
  if (!parse.ok) {
    return { ok: false, errors: parse.errors };
  }

  const store = getSettingsStore();
  await store.setManifestText(DEMO_SETTINGS_PROJECT_ID, yaml);
  revalidatePath(`/p/${slug}/settings/manifest`);
  return { ok: true };
}
