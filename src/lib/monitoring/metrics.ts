/**
 * Prometheus-compatible metrics collector — Tuần 17
 *
 * Lightweight in-process metrics without heavy dependencies.
 * Exports text/plain in Prometheus exposition format.
 *
 * Tracks:
 *   - HTTP request count by method + status + path
 *   - Request duration histogram
 *   - Active connections gauge
 *   - Memory usage
 *   - Uptime
 */

// ── Types ───────────────────────────────────────────────────────

interface CounterEntry {
  labels: Record<string, string>;
  value: number;
}

interface HistogramEntry {
  labels: Record<string, string>;
  sum: number;
  count: number;
  buckets: Map<number, number>; // le → count
}

// ── Global singleton ────────────────────────────────────────────

const globalForMetrics = globalThis as unknown as {
  __projectos_metrics?: MetricsCollector;
};

class MetricsCollector {
  private counters = new Map<string, CounterEntry[]>();
  private histograms = new Map<string, HistogramEntry[]>();
  private gaugeCallbacks = new Map<string, () => number>();
  private startedAt = Date.now();

  // ── Counters ────────────────────────────────────────────────

  increment(name: string, labels: Record<string, string> = {}, value = 1): void {
    if (!this.counters.has(name)) {
      this.counters.set(name, []);
    }
    const entries = this.counters.get(name)!;
    const existing = entries.find((e) => labelsMatch(e.labels, labels));
    if (existing) {
      existing.value += value;
    } else {
      entries.push({ labels, value });
    }
  }

  // ── Histograms ──────────────────────────────────────────────

  observe(name: string, labels: Record<string, string>, value: number): void {
    if (!this.histograms.has(name)) {
      this.histograms.set(name, []);
    }
    const entries = this.histograms.get(name)!;
    let entry = entries.find((e) => labelsMatch(e.labels, labels));
    if (!entry) {
      entry = {
        labels,
        sum: 0,
        count: 0,
        buckets: new Map(DEFAULT_BUCKETS.map((b) => [b, 0])),
      };
      entries.push(entry);
    }
    entry.sum += value;
    entry.count++;
    for (const [le, count] of entry.buckets) {
      if (value <= le) {
        entry.buckets.set(le, count + 1);
      }
    }
  }

  // ── Gauges ──────────────────────────────────────────────────

  registerGauge(name: string, callback: () => number): void {
    this.gaugeCallbacks.set(name, callback);
  }

  // ── Export ──────────────────────────────────────────────────

  toPrometheus(): string {
    const lines: string[] = [];

    // Built-in gauges
    const memUsage = process.memoryUsage();
    lines.push('# HELP projectos_uptime_seconds Process uptime in seconds');
    lines.push('# TYPE projectos_uptime_seconds gauge');
    lines.push(`projectos_uptime_seconds ${Math.floor((Date.now() - this.startedAt) / 1000)}`);

    lines.push('# HELP projectos_memory_rss_bytes Resident set size in bytes');
    lines.push('# TYPE projectos_memory_rss_bytes gauge');
    lines.push(`projectos_memory_rss_bytes ${memUsage.rss}`);

    lines.push('# HELP projectos_memory_heap_used_bytes Heap used in bytes');
    lines.push('# TYPE projectos_memory_heap_used_bytes gauge');
    lines.push(`projectos_memory_heap_used_bytes ${memUsage.heapUsed}`);

    lines.push('# HELP projectos_memory_heap_total_bytes Heap total in bytes');
    lines.push('# TYPE projectos_memory_heap_total_bytes gauge');
    lines.push(`projectos_memory_heap_total_bytes ${memUsage.heapTotal}`);

    // Custom gauges
    for (const [name, callback] of this.gaugeCallbacks) {
      lines.push(`# TYPE ${name} gauge`);
      lines.push(`${name} ${callback()}`);
    }

    // Counters
    for (const [name, entries] of this.counters) {
      lines.push(`# TYPE ${name} counter`);
      for (const entry of entries) {
        lines.push(`${name}${formatLabels(entry.labels)} ${entry.value}`);
      }
    }

    // Histograms
    for (const [name, entries] of this.histograms) {
      lines.push(`# TYPE ${name} histogram`);
      for (const entry of entries) {
        const labelStr = formatLabels(entry.labels);
        for (const [le, count] of entry.buckets) {
          const leLabel = entry.labels
            ? `${labelStr.slice(0, -1)},le="${le}"}`
            : `{le="${le}"}`;
          lines.push(`${name}_bucket${leLabel} ${count}`);
        }
        const infLabel = entry.labels
          ? `${formatLabels(entry.labels).slice(0, -1)},le="+Inf"}`
          : '{le="+Inf"}';
        lines.push(`${name}_bucket${infLabel} ${entry.count}`);
        lines.push(`${name}_sum${formatLabels(entry.labels)} ${entry.sum}`);
        lines.push(`${name}_count${formatLabels(entry.labels)} ${entry.count}`);
      }
    }

    return lines.join('\n') + '\n';
  }

  /** Reset all metrics (for testing) */
  reset(): void {
    this.counters.clear();
    this.histograms.clear();
  }
}

// ── Helpers ─────────────────────────────────────────────────────

const DEFAULT_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

function labelsMatch(a: Record<string, string>, b: Record<string, string>): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => a[k] === b[k]);
}

function formatLabels(labels: Record<string, string>): string {
  const entries = Object.entries(labels);
  if (entries.length === 0) return '';
  return `{${entries.map(([k, v]) => `${k}="${v}"`).join(',')}}`;
}

// ── Singleton ───────────────────────────────────────────────────

export function getMetrics(): MetricsCollector {
  if (!globalForMetrics.__projectos_metrics) {
    globalForMetrics.__projectos_metrics = new MetricsCollector();
  }
  return globalForMetrics.__projectos_metrics;
}

// ── Convenience functions ───────────────────────────────────────

/**
 * Record an HTTP request for metrics.
 */
export function recordHttpRequest(
  method: string,
  path: string,
  statusCode: number,
  durationMs: number
): void {
  const metrics = getMetrics();
  const normalizedPath = normalizePath(path);

  metrics.increment('projectos_http_requests_total', {
    method,
    path: normalizedPath,
    status: String(statusCode),
  });

  metrics.observe(
    'projectos_http_request_duration_seconds',
    { method, path: normalizedPath },
    durationMs / 1000
  );
}

/**
 * Normalize dynamic route segments for metric labels.
 * /api/v1/webhooks/abc123 → /api/v1/webhooks/:id
 */
function normalizePath(path: string): string {
  return path
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
    .replace(/\/[0-9a-f]{24,}/gi, '/:id')
    .replace(/\/\d+/g, '/:id');
}

export { MetricsCollector };
