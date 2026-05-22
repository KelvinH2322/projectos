import { TabNav } from '@/components/project/TabNav';
import { getProjectStore } from '@/lib/project/demo-seed';
import { notFound } from 'next/navigation';
import { KpiChart } from '@/components/project/KpiChart';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function KpisPage({ params }: PageProps) {
  const { slug } = await params;
  const store = getProjectStore();
  const project = await store.getProject(slug);
  if (!project) notFound();

  const defs = await store.listKpiDefs(project.id);
  const data = await Promise.all(
    defs.map(async (def) => {
      const series = await store.getKpiSeries(project.id, def.name, 30);
      return {
        def,
        series: series.map((p) => ({
          value: p.value,
          timestamp: p.timestamp.toISOString(),
        })),
      };
    })
  );

  return (
    <>
      <TabNav projectSlug={slug} activeTab="kpis" />
      <main className="flex-1 bg-muted/10 p-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-1 text-lg font-medium">KPI Charts</h2>
          <p className="mb-6 text-sm text-muted-foreground">
            Last 30 days. Green line = target.
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.map(({ def, series }) => (
              <KpiChart
                key={def.name}
                metricName={def.name}
                label={def.label}
                unit={def.unit}
                target={def.target}
                chartType={def.chartType}
                series={series}
              />
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
