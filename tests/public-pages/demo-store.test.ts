/**
 * Tests for demo store — ViPLC seed data integrity.
 *
 * Verifies that the demo project has all expected data types
 * populated for the /demo page to render correctly.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { getProjectStore } from '@/lib/project/demo-seed';
import type { ProjectSummary, Task, Decision, KpiDef } from '@/lib/project/types';

describe('demo store (ViPLC seed)', () => {
  let store: ReturnType<typeof getProjectStore>;
  let projects: ProjectSummary[];

  beforeAll(async () => {
    store = getProjectStore();
    projects = await store.listProjects();
  });

  it('has at least one project', () => {
    expect(projects.length).toBeGreaterThanOrEqual(1);
  });

  it('first project is ViPLC', () => {
    const demo = projects[0];
    expect(demo).toBeDefined();
    expect(demo.name).toContain('ViPLC');
  });

  it('has a valid project slug', () => {
    const demo = projects[0];
    expect(demo.slug).toBe('viplc');
  });

  describe('tasks', () => {
    let tasks: Task[];

    beforeAll(async () => {
      tasks = await store.listTasks(projects[0].id);
    });

    it('has tasks populated', () => {
      expect(tasks.length).toBeGreaterThan(0);
    });

    it('tasks have required fields', () => {
      for (const task of tasks) {
        expect(task.id).toBeTruthy();
        expect(task.title).toBeTruthy();
        expect(task.status).toBeTruthy();
        expect(task.taskKey).toBeTruthy();
      }
    });

    it('has both done and non-done tasks', () => {
      const done = tasks.filter((t) => t.status === 'done');
      const open = tasks.filter((t) => t.status !== 'done');
      expect(done.length).toBeGreaterThan(0);
      expect(open.length).toBeGreaterThan(0);
    });
  });

  describe('decisions', () => {
    let decisions: Decision[];

    beforeAll(async () => {
      decisions = await store.listDecisions(projects[0].id);
    });

    it('has decisions populated', () => {
      expect(decisions.length).toBeGreaterThan(0);
    });

    it('decisions have required fields', () => {
      for (const dec of decisions) {
        expect(dec.id).toBeTruthy();
        expect(dec.title).toBeTruthy();
        expect(dec.status).toBeTruthy();
      }
    });

    it('has at least one proposed decision', () => {
      const proposed = decisions.filter((d) => d.status === 'proposed');
      expect(proposed.length).toBeGreaterThan(0);
    });
  });

  describe('KPI definitions', () => {
    let kpiDefs: KpiDef[];

    beforeAll(async () => {
      kpiDefs = await store.listKpiDefs(projects[0].id);
    });

    it('has KPI definitions', () => {
      expect(kpiDefs.length).toBeGreaterThan(0);
    });

    it('KPI defs have required fields', () => {
      for (const kpi of kpiDefs) {
        expect(kpi.name).toBeTruthy();
        expect(kpi.label).toBeTruthy();
        expect(kpi.chartType).toBeTruthy();
      }
    });
  });

  describe('phases', () => {
    it('has phases populated', async () => {
      const phases = await store.listPhases(projects[0].id);
      expect(phases.length).toBeGreaterThan(0);
    });

    it('has at least one active phase', async () => {
      const phases = await store.listPhases(projects[0].id);
      const active = phases.filter((p) => p.status === 'active');
      expect(active.length).toBeGreaterThan(0);
    });
  });
});
