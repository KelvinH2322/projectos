'use client';

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

export interface KpiChartProps {
  metricName: string;
  label: string;
  unit?: string;
  target?: string;
  chartType: 'line' | 'bar' | 'gauge';
  series: Array<{ value: number; timestamp: string }>;
}

export function KpiChart({
  label,
  unit,
  target,
  chartType,
  series,
}: KpiChartProps) {
  const data = series.map((p) => ({
    t: new Date(p.timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
    value: p.value,
  }));

  const targetNum = parseTarget(target);
  const latest = series[series.length - 1]?.value;

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-medium">{label}</h3>
        <p className="text-lg font-semibold">
          {latest !== undefined ? format(latest, unit) : '—'}
        </p>
      </div>
      <div className="h-32">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'bar' ? (
            <BarChart data={data}>
              <XAxis dataKey="t" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} width={24} />
              <Tooltip />
              <Bar dataKey="value" fill="#6366f1" />
              {targetNum !== null && (
                <ReferenceLine y={targetNum} stroke="#10b981" strokeDasharray="3 3" />
              )}
            </BarChart>
          ) : (
            <LineChart data={data}>
              <XAxis dataKey="t" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} width={24} domain={['auto', 'auto']} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#6366f1"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              {targetNum !== null && (
                <ReferenceLine y={targetNum} stroke="#10b981" strokeDasharray="3 3" />
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {target && (
        <p className="mt-2 text-xs text-muted-foreground">target {target}</p>
      )}
    </div>
  );
}

function format(v: number, unit?: string): string {
  const num = Number.isInteger(v) ? v.toString() : v.toFixed(2);
  if (unit === 'percent') return `${num}%`;
  if (unit === 'µs') return `${num}µs`;
  if (unit === 'months') return `${num}mo`;
  return num;
}

function parseTarget(target?: string): number | null {
  if (!target) return null;
  const m = target.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}
