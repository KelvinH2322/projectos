import { SettingsNav } from '@/components/settings/SettingsNav';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { cn } from '@/lib/utils';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function AuditPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getSettingsStore();
  const entries = await store.listAuditEntries(DEMO_SETTINGS_PROJECT_ID, 50);

  return (
    <>
      <SettingsNav projectSlug={slug} active="audit" />
      <main className="flex-1 overflow-y-auto p-6">
        <header className="mb-4">
          <h1 className="text-2xl font-semibold">Audit log</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every MCP tool call recorded. Admin-only view.
          </p>
        </header>

        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-muted-foreground">
            <tr className="border-b">
              <th className="px-2 py-2 text-left">Timestamp</th>
              <th className="px-2 py-2 text-left">Actor</th>
              <th className="px-2 py-2 text-left">Tool</th>
              <th className="px-2 py-2 text-right">Latency</th>
              <th className="px-2 py-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b last:border-0">
                <td className="px-2 py-2 text-muted-foreground">
                  {e.timestamp.toLocaleString()}
                </td>
                <td className="px-2 py-2">
                  <span className="mr-1">{e.actorEmoji}</span>
                  {e.actorName}
                </td>
                <td className="px-2 py-2 font-mono text-xs">{e.toolName}</td>
                <td className="px-2 py-2 text-right">{e.latencyMs}ms</td>
                <td className="px-2 py-2 text-center">
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-xs',
                      e.outputSuccess
                        ? 'bg-green-500/10 text-green-700 dark:text-green-300'
                        : 'bg-red-500/10 text-red-700 dark:text-red-300'
                    )}
                  >
                    {e.outputSuccess ? '✓ ok' : '✗ failed'}
                  </span>
                  {!e.outputSuccess && e.outputError && (
                    <p className="mt-0.5 text-xs text-red-700 dark:text-red-300">
                      {e.outputError}
                    </p>
                  )}
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-2 py-6 text-center text-muted-foreground">
                  No tool calls yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </main>
    </>
  );
}
