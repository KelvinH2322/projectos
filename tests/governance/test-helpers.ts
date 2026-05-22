/**
 * Test helpers for governance rules.
 *
 * Builds in-memory RuleContext from minimal data — no DB needed.
 */

import type {
  RuleContext,
  RuleTask,
  RuleDecision,
  RulePhase,
  RuleParticipant,
  RuleKpiMeasurement,
  RuleEvent,
} from '@/lib/governance/types';
import type { Manifest } from '@/lib/manifest/schema';

export interface MockFixtures {
  now?: Date;
  projectId?: string;
  projectCreatedAt?: Date;
  manifest?: Partial<Manifest>;
  phases?: RulePhase[];
  tasks?: RuleTask[];
  decisions?: RuleDecision[];
  participants?: RuleParticipant[];
  kpiSeries?: Record<string, RuleKpiMeasurement[]>;
  events?: RuleEvent[];
}

/**
 * Build a complete RuleContext from minimal fixtures.
 * Defaults: now = 2026-05-22T12:00:00Z, projectId = 'p1', no data.
 */
export function buildContext(f: MockFixtures = {}): RuleContext {
  const now = f.now ?? new Date('2026-05-22T12:00:00.000Z');
  const projectId = f.projectId ?? 'p1';
  const phases = f.phases ?? [];
  const tasks = f.tasks ?? [];
  const decisions = f.decisions ?? [];
  const participants = f.participants ?? [];
  const kpiSeries = f.kpiSeries ?? {};
  const events = f.events ?? [];

  const baseManifest: Manifest = {
    version: 1,
    project: {
      name: 'Test',
      status: 'active',
      timezone: 'UTC',
    },
    participants: { humans: [], agents: [] },
    phases: [
      {
        id: 'p1',
        order: 1,
        name: 'P1',
        status: 'active',
        deliverable_criteria: {},
        lead_measures: [],
      },
    ],
    channels: [],
    custom_roles: [],
    governance: {},
    kpis: [],
    integrations: {},
    mcp: {},
    metadata: {},
  };
  const manifest: Manifest = {
    ...baseManifest,
    ...(f.manifest ?? {}),
    project: { ...baseManifest.project, ...(f.manifest?.project ?? {}) },
    governance: { ...baseManifest.governance, ...(f.manifest?.governance ?? {}) },
  } as Manifest;

  return {
    projectId,
    now,
    manifest,
    project: {
      id: projectId,
      startDate: null,
      createdAt: f.projectCreatedAt ?? new Date('2025-01-01T00:00:00Z'),
    },

    async getPhases() {
      return phases;
    },

    async getTasks(filter = {}) {
      return tasks.filter((t) => {
        if (filter.phaseId && t.phaseId !== filter.phaseId) return false;
        if (filter.assigneeId && t.assigneeParticipantId !== filter.assigneeId)
          return false;
        if (filter.status && t.status !== filter.status) return false;
        if (
          filter.isDeliverable !== undefined &&
          t.isDeliverable !== filter.isDeliverable
        )
          return false;
        if (filter.tags && filter.tags.length > 0) {
          if (!filter.tags.some((tag) => t.tags.includes(tag))) return false;
        }
        if (filter.completedSince) {
          if (!t.completedAt) return false;
          if (t.completedAt < filter.completedSince) return false;
        }
        return true;
      });
    },

    async getDecisions(filter = {}) {
      return decisions.filter((d) => {
        if (filter.status && d.status !== filter.status) return false;
        return true;
      });
    },

    async getParticipants() {
      return participants;
    },

    async getKpiSeries(metricName: string, sinceDays: number) {
      const cutoff = new Date(now.getTime() - sinceDays * 86400_000);
      return (kpiSeries[metricName] ?? []).filter((m) => m.timestamp >= cutoff);
    },

    async getEvents(filter = {}) {
      return events.filter((e) => {
        if (filter.since && e.createdAt < filter.since) return false;
        if (filter.type && e.type !== filter.type) return false;
        return true;
      });
    },
  };
}

export function makePhase(p: Partial<RulePhase>): RulePhase {
  return {
    id: p.id ?? 'phase-1',
    projectId: p.projectId ?? 'p1',
    order: p.order ?? 1,
    name: p.name ?? 'Phase 1',
    status: p.status ?? 'active',
    deliverableCriteria: p.deliverableCriteria ?? {},
    leadMeasures: p.leadMeasures ?? [],
  };
}

export function makeTask(p: Partial<RuleTask>): RuleTask {
  return {
    id: p.id ?? `t-${Math.random().toString(36).slice(2, 8)}`,
    projectId: p.projectId ?? 'p1',
    phaseId: p.phaseId ?? null,
    assigneeParticipantId: p.assigneeParticipantId ?? null,
    title: p.title ?? 'Task',
    status: p.status ?? 'todo',
    isDeliverable: p.isDeliverable ?? false,
    tags: p.tags ?? [],
    startedAt: p.startedAt ?? null,
    completedAt: p.completedAt ?? null,
    createdAt: p.createdAt ?? new Date('2026-05-01T00:00:00Z'),
  };
}

export function makeDecision(p: Partial<RuleDecision>): RuleDecision {
  return {
    id: p.id ?? `d-${Math.random().toString(36).slice(2, 8)}`,
    projectId: p.projectId ?? 'p1',
    adrNumber: p.adrNumber ?? 1,
    title: p.title ?? 'ADR',
    status: p.status ?? 'proposed',
    proposedById: p.proposedById ?? null,
    createdAt: p.createdAt ?? new Date('2026-05-01T00:00:00Z'),
    decidedAt: p.decidedAt ?? null,
  };
}

export function makeParticipant(p: Partial<RuleParticipant>): RuleParticipant {
  return {
    id: p.id ?? `p-${Math.random().toString(36).slice(2, 8)}`,
    projectId: p.projectId ?? 'p1',
    displayName: p.displayName ?? 'Test User',
    roles: p.roles ?? ['member'],
    type: p.type ?? 'human',
  };
}
