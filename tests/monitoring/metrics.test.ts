/**
 * Tests for Prometheus metrics collector.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MetricsCollector, recordHttpRequest, getMetrics } from '@/lib/monitoring/metrics';

describe('MetricsCollector', () => {
  let metrics: MetricsCollector;

  beforeEach(() => {
    metrics = new MetricsCollector();
  });

  describe('counters', () => {
    it('increments a counter', () => {
      metrics.increment('test_counter', { method: 'GET' });
      metrics.increment('test_counter', { method: 'GET' });

      const output = metrics.toPrometheus();
      expect(output).toContain('test_counter{method="GET"} 2');
    });

    it('tracks separate label sets', () => {
      metrics.increment('test_counter', { method: 'GET' });
      metrics.increment('test_counter', { method: 'POST' });

      const output = metrics.toPrometheus();
      expect(output).toContain('test_counter{method="GET"} 1');
      expect(output).toContain('test_counter{method="POST"} 1');
    });

    it('increments by custom value', () => {
      metrics.increment('test_counter', {}, 5);
      const output = metrics.toPrometheus();
      expect(output).toContain('test_counter 5');
    });
  });

  describe('histograms', () => {
    it('observes values with buckets', () => {
      metrics.observe('test_duration', { path: '/api' }, 0.05);
      metrics.observe('test_duration', { path: '/api' }, 0.15);

      const output = metrics.toPrometheus();
      expect(output).toContain('test_duration_count{path="/api"} 2');
      expect(output).toContain('test_duration_sum{path="/api"}');
      expect(output).toContain('le="+Inf"');
    });
  });

  describe('gauges', () => {
    it('registers and reports gauges', () => {
      let value = 42;
      metrics.registerGauge('test_gauge', () => value);

      let output = metrics.toPrometheus();
      expect(output).toContain('test_gauge 42');

      value = 100;
      output = metrics.toPrometheus();
      expect(output).toContain('test_gauge 100');
    });
  });

  describe('built-in metrics', () => {
    it('includes uptime', () => {
      const output = metrics.toPrometheus();
      expect(output).toContain('projectos_uptime_seconds');
    });

    it('includes memory metrics', () => {
      const output = metrics.toPrometheus();
      expect(output).toContain('projectos_memory_rss_bytes');
      expect(output).toContain('projectos_memory_heap_used_bytes');
      expect(output).toContain('projectos_memory_heap_total_bytes');
    });
  });

  describe('toPrometheus', () => {
    it('outputs valid Prometheus format', () => {
      metrics.increment('http_requests', { method: 'GET', status: '200' });

      const output = metrics.toPrometheus();
      // Must end with newline
      expect(output.endsWith('\n')).toBe(true);
      // Must have TYPE annotations
      expect(output).toContain('# TYPE');
    });
  });

  describe('reset', () => {
    it('clears all counters and histograms', () => {
      metrics.increment('test_counter');
      metrics.observe('test_hist', {}, 1);
      metrics.reset();

      const output = metrics.toPrometheus();
      expect(output).not.toContain('test_counter');
      expect(output).not.toContain('test_hist');
    });
  });
});

describe('recordHttpRequest', () => {
  it('records request metrics', () => {
    // Use the global singleton
    const metrics = getMetrics();
    metrics.reset();

    recordHttpRequest('GET', '/api/v1/tasks', 200, 50);
    recordHttpRequest('POST', '/api/v1/tasks', 201, 120);

    const output = metrics.toPrometheus();
    expect(output).toContain('projectos_http_requests_total');
    expect(output).toContain('projectos_http_request_duration_seconds');
  });

  it('normalizes dynamic path segments', () => {
    const metrics = getMetrics();
    metrics.reset();

    recordHttpRequest('GET', '/api/v1/webhooks/550e8400-e29b-41d4-a716-446655440000', 200, 30);

    const output = metrics.toPrometheus();
    expect(output).toContain('/api/v1/webhooks/:id');
    expect(output).not.toContain('550e8400');
  });
});
