import { SettingsNav } from '@/components/settings/SettingsNav';
import { ManifestEditor } from '@/components/settings/ManifestEditor';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { saveManifestAction } from './actions';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function ManifestPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getSettingsStore();
  const text = await store.getManifestText(DEMO_SETTINGS_PROJECT_ID);
  const save = saveManifestAction.bind(null, slug);

  return (
    <>
      <SettingsNav projectSlug={slug} active="manifest" />
      <main className="flex-1 overflow-y-auto p-6">
        <header className="mb-4">
          <h1 className="text-2xl font-semibold">manifest.yaml</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Single source of truth for project config. Validated on save.
            Monaco editor coming in Vòng 2 — textarea for now.
          </p>
        </header>

        <ManifestEditor initialText={text} saveAction={save} />
      </main>
    </>
  );
}
