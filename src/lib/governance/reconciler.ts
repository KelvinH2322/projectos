/**
 * Violation reconciler.
 *
 * Given the latest snapshot of violations from rule evaluation, reconcile
 * with the stored set:
 *   - NEW (in current, not in stored) → create violation row + publish notification
 *   - EXISTING (in both) → update last_detected_at, no new notification
 *   - RESOLVED (in stored, not in current) → mark status='resolved', publish resolution
 *
 * Designed to be DB-agnostic: takes injected adapters for current state queries
 * and mutations. Production binds to Drizzle; tests use in-memory stubs.
 */

import type { Violation, Severity } from './types';

export interface StoredViolation {
  id: string;
  ruleId: string;
  violationKey: string;
  severity: Severity;
  status: 'active' | 'snoozed' | 'resolved';
}

export interface ReconcilerAdapter {
  /** All ACTIVE or SNOOZED violations currently in DB for this (project, rule). */
  getActive(projectId: string, ruleId: string): Promise<StoredViolation[]>;
  /** Insert a new violation row. */
  create(projectId: string, ruleId: string, v: Violation): Promise<string>;
  /** Update last_detected_at + (optionally) severity. */
  touch(id: string, severity: Severity): Promise<void>;
  /** Mark resolved. */
  resolve(id: string): Promise<void>;
}

export interface ReconcileSummary {
  ruleId: string;
  created: string[]; // violation ids
  touched: string[]; // existing kept
  resolved: string[]; // ids marked resolved
}

export async function reconcileViolations(
  projectId: string,
  ruleId: string,
  current: Violation[],
  adapter: ReconcilerAdapter
): Promise<ReconcileSummary> {
  const stored = await adapter.getActive(projectId, ruleId);

  const storedByKey = new Map(stored.map((s) => [s.violationKey, s]));
  const currentByKey = new Map(current.map((v) => [v.key, v]));

  const created: string[] = [];
  const touched: string[] = [];
  const resolved: string[] = [];

  // 1) NEW or EXISTING
  for (const v of current) {
    const existing = storedByKey.get(v.key);
    if (!existing) {
      const id = await adapter.create(projectId, ruleId, v);
      created.push(id);
    } else {
      await adapter.touch(existing.id, v.severity);
      touched.push(existing.id);
    }
  }

  // 2) RESOLVED (stored but not in current)
  for (const s of stored) {
    if (!currentByKey.has(s.violationKey) && s.status === 'active') {
      await adapter.resolve(s.id);
      resolved.push(s.id);
    }
  }

  return { ruleId, created, touched, resolved };
}
