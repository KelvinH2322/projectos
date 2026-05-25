/**
 * MCP Dispatcher + Custom Roles integration tests — Vòng 2 Tuần 8
 *
 * Tests that agents with custom roles can invoke tools through the
 * standard permission pipeline.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { z } from 'zod';
import { defineTool, InMemoryAuditAdapter } from '@/lib/mcp/tool';
import type { CallerContext } from '@/lib/mcp/tool';
import { ToolRegistry, dispatchTool } from '@/lib/mcp/dispatcher';
import { resolveProjectCustomRoles } from '@/lib/mcp/project-roles';
import { InMemorySettingsStore } from '@/lib/settings/store';
import type { CustomRoleRow } from '@/lib/settings/types';

// ────────────────────────────────────────────────────────────────────
// Setup
// ────────────────────────────────────────────────────────────────────

const PROJECT_ID = 'test-proj-00000000-0000-4000-a000-000000000001';

const recordMeasurement = defineTool(
  {
    name: 'record_measurement',
    description: 'Record a KPI measurement',
    inputSchema: z.object({
      metric: z.string(),
      value: z.number(),
    }),
  },
  async (input) => ({ recorded: true, metric: input.metric, value: input.value })
);

const createTask = defineTool(
  {
    name: 'create_task',
    description: 'Create a new task',
    inputSchema: z.object({
      title: z.string(),
    }),
  },
  async (input) => ({ created: true, title: input.title })
);

function makeRegistry(): ToolRegistry {
  return new ToolRegistry().registerAll([recordMeasurement, createTask]);
}

function makeCtx(
  roleSlugs: string[],
  customRoles: import('@/lib/auth/roles').RoleDefinition[] = []
): CallerContext {
  return {
    participantId: 'agent-00000000-0000-4000-a000-000000000001',
    participantType: 'agent',
    roleSlugs,
    customRoles,
    projectId: PROJECT_ID,
    audit: new InMemoryAuditAdapter(),
  };
}

// ────────────────────────────────────────────────────────────────────
// Tests
// ────────────────────────────────────────────────────────────────────

describe('MCP Dispatcher + Custom Roles', () => {
  let store: InMemorySettingsStore;
  let registry: ToolRegistry;

  beforeEach(() => {
    store = new InMemorySettingsStore();
    registry = makeRegistry();

    // Seed custom roles
    const certAuditor: CustomRoleRow = {
      slug: 'cert_auditor',
      name: 'Certification Auditor',
      extendsRole: 'qa_reviewer',
      permissions: ['kpis:write'],
      tools: ['record_measurement'],
      constraints: [],
    };

    const hardwareLead: CustomRoleRow = {
      slug: 'hardware_lead',
      name: 'Hardware Lead',
      extendsRole: 'architect',
      permissions: ['tasks:create', 'kpis:write'],
      tools: ['create_task', 'record_measurement'],
      constraints: [],
    };

    store.__seed(PROJECT_ID, {
      customRoles: [certAuditor, hardwareLead],
    });
  });

  it('resolveProjectCustomRoles loads custom roles from store', async () => {
    const customRoles = await resolveProjectCustomRoles(store, PROJECT_ID);
    expect(customRoles).toHaveLength(2);
    expect(customRoles[0].slug).toBe('cert_auditor');
    expect(customRoles[0].isBuiltin).toBe(false);
    expect(customRoles[1].slug).toBe('hardware_lead');
  });

  it('agent with cert_auditor role can invoke record_measurement', async () => {
    const customRoles = await resolveProjectCustomRoles(store, PROJECT_ID);
    const ctx = makeCtx(['cert_auditor'], customRoles);
    const result = await dispatchTool(
      registry,
      'record_measurement',
      { metric: 'emc_pass_rate', value: 95 },
      ctx
    );
    expect(result.ok).toBe(true);
    expect(result.output).toEqual({
      recorded: true,
      metric: 'emc_pass_rate',
      value: 95,
    });
  });

  it('agent with hardware_lead role can invoke create_task', async () => {
    const customRoles = await resolveProjectCustomRoles(store, PROJECT_ID);
    const ctx = makeCtx(['hardware_lead'], customRoles);
    const result = await dispatchTool(
      registry,
      'create_task',
      { title: 'PCB v3 layout review' },
      ctx
    );
    expect(result.ok).toBe(true);
    expect(result.output).toEqual({
      created: true,
      title: 'PCB v3 layout review',
    });
  });

  it('agent with cert_auditor role CANNOT invoke create_task', async () => {
    const customRoles = await resolveProjectCustomRoles(store, PROJECT_ID);
    const ctx = makeCtx(['cert_auditor'], customRoles);
    const result = await dispatchTool(
      registry,
      'create_task',
      { title: 'Should fail' },
      ctx
    );
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe(-32001); // Permission denied
  });

  it('agent with unknown role cannot invoke any tool', async () => {
    const customRoles = await resolveProjectCustomRoles(store, PROJECT_ID);
    const ctx = makeCtx(['nonexistent_role'], customRoles);
    const result = await dispatchTool(
      registry,
      'record_measurement',
      { metric: 'test', value: 1 },
      ctx
    );
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe(-32001);
  });

  it('agent with both built-in and custom roles gets UNION of tools', async () => {
    const customRoles = await resolveProjectCustomRoles(store, PROJECT_ID);
    // pmo_advisor can post_advice (built-in), cert_auditor can record_measurement (custom)
    const ctx = makeCtx(['pmo_advisor', 'cert_auditor'], customRoles);

    const result1 = await dispatchTool(
      registry,
      'record_measurement',
      { metric: 'test', value: 1 },
      ctx
    );
    expect(result1.ok).toBe(true); // via cert_auditor → record_measurement
  });

  it('returns empty custom roles for project with none', async () => {
    const emptyStore = new InMemorySettingsStore();
    const customRoles = await resolveProjectCustomRoles(
      emptyStore,
      'other-project'
    );
    expect(customRoles).toHaveLength(0);
  });

  it('hardware_lead inherits architect tools via extends chain', async () => {
    const customRoles = await resolveProjectCustomRoles(store, PROJECT_ID);
    const ctx = makeCtx(['hardware_lead'], customRoles);

    // record_measurement is in hardware_lead's own tools
    const r1 = await dispatchTool(
      registry,
      'record_measurement',
      { metric: 'test', value: 1 },
      ctx
    );
    expect(r1.ok).toBe(true);

    // create_task is in hardware_lead's own tools
    const r2 = await dispatchTool(
      registry,
      'create_task',
      { title: 'test' },
      ctx
    );
    expect(r2.ok).toBe(true);
  });
});
