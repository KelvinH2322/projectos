import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { ToolRegistry, dispatchTool } from '@/lib/mcp/dispatcher';
import {
  defineTool,
  InMemoryAuditAdapter,
  type CallerContext,
} from '@/lib/mcp/tool';
import { InMemoryToolStore } from '@/lib/mcp/store';
import { buildAllTools } from '@/lib/mcp/tools';

const PROJ = '01234567-89ab-4cde-9012-3456789abcde';
const PARTICIPANT = '11111111-2222-4333-8444-555555555555';

function makeCtx(over: Partial<CallerContext> = {}): CallerContext {
  return {
    participantId: PARTICIPANT,
    participantType: 'agent',
    roleSlugs: ['scrum_master'],
    projectId: PROJ,
    audit: new InMemoryAuditAdapter(),
    ...over,
  };
}

describe('ToolRegistry', () => {
  it('registers tools by name', () => {
    const r = new ToolRegistry();
    const t = defineTool(
      { name: 'foo_tool', description: '', inputSchema: z.object({}) },
      async () => ({})
    );
    r.register(t);
    expect(r.get('foo_tool')).toBe(t);
    expect(r.names()).toEqual(['foo_tool']);
    expect(r.size()).toBe(1);
  });

  it('throws on duplicate registration', () => {
    const r = new ToolRegistry();
    const make = () =>
      defineTool(
        { name: 'dup', description: '', inputSchema: z.object({}) },
        async () => ({})
      );
    r.register(make());
    expect(() => r.register(make())).toThrow(/duplicate/i);
  });

  it('registerAll() adds many at once', () => {
    const r = new ToolRegistry();
    const store = new InMemoryToolStore();
    r.registerAll(buildAllTools(store));
    expect(r.size()).toBe(6);
    expect(r.names()).toEqual(
      expect.arrayContaining([
        'create_task',
        'start_task',
        'complete_task',
        'record_measurement',
        'acknowledge_violation',
        'post_advice',
      ])
    );
  });

  it('describe() returns MCP-tools-list shape', () => {
    const r = new ToolRegistry();
    r.registerAll(buildAllTools(new InMemoryToolStore()));
    const desc = r.describe();
    expect(desc).toHaveLength(6);
    expect(desc[0]).toHaveProperty('name');
    expect(desc[0]).toHaveProperty('description');
  });
});

describe('dispatchTool', () => {
  function setup() {
    const store = new InMemoryToolStore();
    const registry = new ToolRegistry().registerAll(buildAllTools(store));
    return { registry, store };
  }

  it('dispatches a known tool successfully', async () => {
    const { registry } = setup();
    const r = await dispatchTool(
      registry,
      'create_task',
      { project_id: PROJ, title: 'X' },
      makeCtx()
    );
    expect(r.ok).toBe(true);
    expect(r.output).toBeDefined();
  });

  it('returns -32601 for unknown tool', async () => {
    const { registry } = setup();
    const r = await dispatchTool(
      registry,
      'nonexistent_tool',
      {},
      makeCtx()
    );
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe(-32601);
    expect(r.error?.message).toMatch(/method not found/i);
  });

  it('propagates -32001 from permission failure', async () => {
    const { registry } = setup();
    const r = await dispatchTool(
      registry,
      'create_task',
      { project_id: PROJ, title: 'X' },
      makeCtx({ roleSlugs: ['pmo_advisor'] })  // lacks create_task
    );
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe(-32001);
  });

  it('propagates -32003 from input validation', async () => {
    const { registry } = setup();
    const r = await dispatchTool(
      registry,
      'create_task',
      { project_id: 'not-a-uuid', title: 'X' },
      makeCtx()
    );
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe(-32003);
  });

  it('propagates -32000 from handler error', async () => {
    const { registry } = setup();
    const fakeTaskId = '22222222-3333-4444-9555-666666666666';
    const r = await dispatchTool(
      registry,
      'complete_task',
      { task_id: fakeTaskId },
      makeCtx({ roleSlugs: ['admin'], participantType: 'human' })
    );
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe(-32000);
  });
});
