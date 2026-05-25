import { SettingsNav } from '@/components/settings/SettingsNav';
import { getSettingsStore, DEMO_SETTINGS_PROJECT_ID } from '@/lib/settings/demo-seed';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import type { RuleConfig } from '@/lib/settings/types';
import { updateRuleAction } from './actions';

interface PageProps {
  params: Promise<{ slug: string }>;
}

const RULE_META: Record<RuleConfig['ruleId'], { name: string; theory: string }> = {
  phase_gate: { name: 'Phase Gate', theory: 'PMBoK §4.4.3.5' },
  wip_limit: { name: 'WIP Limit', theory: 'Lean / TPS' },
  decision_latency: { name: 'Decision Latency', theory: 'Drucker, Effective Executive Ch.7' },
  output_activity: { name: 'Output vs Activity', theory: 'Drucker, Managing for Results §1' },
  lead_measure: { name: 'Lead Measure Health', theory: '4DX Discipline 2' },
};

export default async function RulesPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getSettingsStore();
  const configs = await store.listRuleConfigs(DEMO_SETTINGS_PROJECT_ID);

  return (
    <>
      <SettingsNav projectSlug={slug} active="rules" />
      <main className="flex-1 overflow-y-auto p-6">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold">Governance Rules</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Engine evaluates every 5 minutes. Tune thresholds here.
          </p>
        </header>

        <div className="space-y-4">
          {configs.map((rc) => {
            const meta = RULE_META[rc.ruleId];
            const action = updateRuleAction.bind(null, slug, rc.ruleId);
            return (
              <form
                key={rc.ruleId}
                action={action}
                className="rounded-lg border bg-card p-5"
              >
                <header className="mb-3 flex items-center gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="enabled"
                      defaultChecked={rc.enabled}
                      className="h-4 w-4"
                    />
                    <span className="font-semibold">{meta.name}</span>
                  </label>
                  <span className="text-xs text-muted-foreground">{meta.theory}</span>
                </header>

                <div className="grid gap-3 sm:grid-cols-2">
                  {Object.entries(rc.config).map(([k, v]) => {
                    if (typeof v === 'object' && v !== null) {
                      return (
                        <div key={k} className="sm:col-span-2">
                          <Label className="text-xs">{k} (JSON)</Label>
                          <Input
                            name={k}
                            defaultValue={JSON.stringify(v)}
                            className="font-mono text-xs"
                            readOnly
                          />
                          <p className="mt-1 text-xs text-muted-foreground">
                            Nested config — edit in manifest.yaml for now
                          </p>
                        </div>
                      );
                    }
                    return (
                      <div key={k}>
                        <Label htmlFor={`${rc.ruleId}-${k}`} className="text-xs">
                          {k}
                        </Label>
                        <Input
                          id={`${rc.ruleId}-${k}`}
                          name={k}
                          defaultValue={String(v)}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex justify-end">
                  <Button type="submit" size="sm">
                    Save changes
                  </Button>
                </div>
              </form>
            );
          })}
        </div>
      </main>
    </>
  );
}
