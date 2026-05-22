/**
 * Governance Engine — shared types
 *
 * Source: docs/spec-v2/04-GOVERNANCE-ENGINE.md
 *
 * Design: rules are **pure functions over an injected context**. The context
 * provides query callbacks; production wires real DB queries, tests inject
 * fake data. Rules themselves have NO direct DB import → 100% unit-testable.
 */

import type { Manifest, Phase } from '@/lib/manifest/schema';

// ────────────────────────────────────────────────────────────────────
// Domain shapes (subset — only what rules need)
// ────────────────────────────────────────────────────────────────────

export type TaskStatus =
  | 'todo'
  | 'in_progress'
  | 'blocked'
  | 'done'
  | 'cancelled';

export type DecisionStatus =
  | 'proposed'
  | 'voting'
  | 'accepted'
  | 'rejected'
  | 'deprecated'
  | 'superseded';

export type PhaseStatus =
  | 'planned'
  | 'active'
  | 'transitioning'
  | 'completed';

export interface RuleTask {
  id: string;
  projectId: string;
  phaseId: string | null;
  assigneeParticipantId: string | null;
  title: string;
  status: TaskStatus;
  isDeliverable: boolean;
  tags: string[];
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}

export interface RuleDecision {
  id: string;
  projectId: string;
  adrNumber: number;
  title: string;
  status: DecisionStatus;
  proposedById: string | null;
  createdAt: Date;
  decidedAt: Date | null;
}

export interface RulePhase {
  id: string;
  projectId: string;
  order: number;
  name: string;
  status: PhaseStatus;
  deliverableCriteria: {
    required_task_tags?: string[];
    required_decisions?: (string | number)[];
    coverage_min?: number;
  };
  leadMeasures: Array<{
    name: string;
    target?: string;
    trend?: string;
    unit?: string;
  }>;
}

export interface RuleParticipant {
  id: string;
  projectId: string;
  displayName: string;
  roles: string[];
  type: 'human' | 'agent';
}

export interface RuleKpiMeasurement {
  metricName: string;
  value: number;
  timestamp: Date;
}

export interface RuleEvent {
  type: string;
  createdAt: Date;
}

// ────────────────────────────────────────────────────────────────────
// Rule contract
// ────────────────────────────────────────────────────────────────────

export type Severity = 'info' | 'warning' | 'critical';

export interface Violation {
  /** Unique per (rule, project, target). Used for dedup + reconcile. */
  key: string;
  severity: Severity;
  target: {
    type: 'project' | 'participant' | 'task' | 'phase' | 'decision';
    id: string;
  };
  message: string;
  context: Record<string, unknown>;
  suggestedActions?: string[];
}

export interface RuleResult {
  ruleId: string;
  evaluatedAt: Date;
  violations: Violation[];
}

/**
 * Context passed to rules. Production binds real DB queries; tests use stubs.
 */
export interface RuleContext {
  projectId: string;
  now: Date;
  /** Parsed manifest.yaml (already validated by Zod). */
  manifest: Manifest;
  /** Project metadata. */
  project: {
    id: string;
    startDate: Date | null;
    createdAt: Date;
  };

  /** Query callbacks — keep narrow + composable */
  getPhases(): Promise<RulePhase[]>;
  getTasks(filter?: Partial<{
    phaseId: string;
    assigneeId: string;
    status: TaskStatus;
    tags: string[];
    isDeliverable: boolean;
    completedSince: Date;
  }>): Promise<RuleTask[]>;
  getDecisions(filter?: Partial<{ status: DecisionStatus }>): Promise<RuleDecision[]>;
  getParticipants(): Promise<RuleParticipant[]>;
  getKpiSeries(metricName: string, sinceDays: number): Promise<RuleKpiMeasurement[]>;
  getEvents(filter?: Partial<{ since: Date; type: string }>): Promise<RuleEvent[]>;
}

export interface Rule {
  id: string;
  name: string;
  description: string;
  theoreticalReference: string;
  evaluate(ctx: RuleContext): Promise<RuleResult>;
}

// ────────────────────────────────────────────────────────────────────
// Helpers used by multiple rules
// ────────────────────────────────────────────────────────────────────

/**
 * Compare a numeric value against a target string like ">=80", "<=500", "=0".
 * Returns true if `value` satisfies the target.
 */
export function matchesTarget(value: number, target: string): boolean {
  const trimmed = target.trim();
  const match = trimmed.match(/^(>=|<=|>|<|=|==)\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) {
    // Default: treat as exact match
    return value === Number(trimmed);
  }
  const [, op, numStr] = match;
  const num = Number(numStr);
  switch (op) {
    case '>=':
      return value >= num;
    case '<=':
      return value <= num;
    case '>':
      return value > num;
    case '<':
      return value < num;
    case '=':
    case '==':
      return value === num;
    default:
      return false;
  }
}

/**
 * Parse a duration string like "7d", "24h" → milliseconds.
 */
export function parseDurationMs(s: string): number {
  const match = s.trim().match(/^(\d+)([dhm])$/i);
  if (!match) {
    throw new Error(`Invalid duration: "${s}". Expected like "7d", "24h", "30m".`);
  }
  const [, num, unit] = match;
  const n = Number(num);
  const ms =
    unit === 'd' ? 86400_000 : unit === 'h' ? 3_600_000 : 60_000;
  return n * ms;
}

/** Days between two dates (signed: positive if `b` is later). */
export function daysBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 86400_000;
}

export type { Phase, Manifest };
