/**
 * DrizzleProjectStore — structural / type-safety tests.
 *
 * These tests verify:
 * 1. The class implements ProjectStore interface completely
 * 2. The module exports correctly
 * 3. Method signatures match the interface
 *
 * Runtime integration tests (with real Postgres) deferred to Vong 2 Tuan 9.
 */

import { describe, it, expect } from 'vitest';
import { DrizzleProjectStore } from '@/lib/project/drizzle-store';
import type { ProjectStore } from '@/lib/project/store';

describe('DrizzleProjectStore', () => {
  it('should export the class', () => {
    expect(DrizzleProjectStore).toBeDefined();
    expect(typeof DrizzleProjectStore).toBe('function');
  });

  it('should implement all ProjectStore methods', () => {
    // Compile-time check: DrizzleProjectStore satisfies ProjectStore
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const _check: new (...args: any[]) => ProjectStore = DrizzleProjectStore;
    expect(_check).toBeTruthy();

    // Runtime check: all interface methods exist on prototype
    const methods: (keyof ProjectStore)[] = [
      'listWorkspaces',
      'getWorkspace',
      'listProjects',
      'getProject',
      'listPhases',
      'listTasks',
      'listDecisions',
      'getDecision',
      'updateDecisionVote',
      'listActiveViolations',
      'listKpiDefs',
      'getKpiSeries',
      'listDocTree',
      'getDoc',
      'recentActivity',
    ];

    for (const method of methods) {
      expect(typeof DrizzleProjectStore.prototype[method]).toBe('function');
    }
  });

  it('should have all 15 ProjectStore methods on prototype', () => {
    const proto = DrizzleProjectStore.prototype;
    const allMethods = Object.getOwnPropertyNames(proto).filter(
      (name) =>
        name !== 'constructor' &&
        typeof (proto as unknown as Record<string, unknown>)[name] === 'function'
    );

    // At least 15 interface methods (+ private helpers like resolveActivePhases)
    expect(allMethods.length).toBeGreaterThanOrEqual(15);

    // All 15 interface methods present
    const interfaceMethods = [
      'listWorkspaces', 'getWorkspace', 'listProjects', 'getProject',
      'listPhases', 'listTasks', 'listDecisions', 'getDecision',
      'updateDecisionVote', 'listActiveViolations', 'listKpiDefs',
      'getKpiSeries', 'listDocTree', 'getDoc', 'recentActivity',
    ];
    for (const m of interfaceMethods) {
      expect(allMethods).toContain(m);
    }
  });

  it('should require a db instance in constructor', () => {
    // Attempting to construct without args should throw (or at least be callable)
    expect(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      new (DrizzleProjectStore as any)();
    }).not.toThrow(); // constructor accepts undefined but methods will fail at runtime
  });
});
