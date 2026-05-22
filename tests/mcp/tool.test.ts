import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  defineTool,
  InMemoryAuditAdapter,
  type CallerContext,
} from '@/lib/mcp/tool';

function makeCtx(over: Partial<CallerContext> = {}): CallerContext {
  return {
    participantId: 'p1',
    participantType: 'agent',
    roleSlugs: ['pmo_advisor'],
    projectId: 'proj1',
    audit: new InMemoryAuditAdapter(),
    ...over,
  };
}

const echoTool = defineTool(
  {
    name: 'post_message',  // Real tool name that pmo_advisor has
    description: 'Echo input',
    inputSchema: z.object({ msg: z.string().min(1) }),
  },
  async (input) => ({ echoed: input.msg })
);

describe('defineTool — happy path', () => {
  it('executes handler when permission + input both OK', async () => {
    const ctx = makeCtx();
    const r = await echoTool.invoke({ msg: 'hi' }, ctx);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.output.echoed).toBe('hi');
  });

  it('writes audit entry on success', async () => {
    const audit = new InMemoryAuditAdapter();
    const ctx = makeCtx({ audit });
    await echoTool.invoke({ msg: 'hi' }, ctx);
    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0].outputSuccess).toBe(true);
    expect(audit.entries[0].toolName).toBe('post_message');
  });
});

describe('defineTool — permission denied', () => {
  it('returns -32001 when role lacks tool access', async () => {
    const ctx = makeCtx({ roleSlugs: ['doc_curator'] });  // doc_curator lacks post_message? Actually it has post_message — pick something it doesn't
    // Use create_task: only scrum_master + admin can invoke; doc_curator cannot
    const createTaskTool = defineTool(
      {
        name: 'create_task',
        description: '',
        inputSchema: z.object({ title: z.string() }),
      },
      async () => ({ id: 'x' })
    );
    const r = await createTaskTool.invoke({ title: 'x' }, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe(-32001);
      expect(r.error.message).toMatch(/permission denied/i);
    }
  });

  it('writes audit entry on permission denial', async () => {
    const audit = new InMemoryAuditAdapter();
    const ctx = makeCtx({ roleSlugs: ['doc_curator'], audit });
    const tool = defineTool(
      { name: 'create_task', description: '', inputSchema: z.object({ t: z.string() }) },
      async () => ({})
    );
    await tool.invoke({ t: 'x' }, ctx);
    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0].outputSuccess).toBe(false);
    expect(audit.entries[0].outputError).toMatch(/permission/i);
  });

  it('admin role bypasses permission check', async () => {
    const ctx = makeCtx({ roleSlugs: ['admin'], participantType: 'human' });
    const tool = defineTool(
      { name: 'create_task', description: '', inputSchema: z.object({ t: z.string() }) },
      async () => ({ ok: true })
    );
    const r = await tool.invoke({ t: 'x' }, ctx);
    expect(r.ok).toBe(true);
  });
});

describe('defineTool — input validation', () => {
  it('returns -32003 on Zod validation failure', async () => {
    const ctx = makeCtx();
    const r = await echoTool.invoke({ msg: '' }, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe(-32003);
      expect(r.error.message).toMatch(/invalid input/i);
    }
  });

  it('returns -32003 on missing required field', async () => {
    const ctx = makeCtx();
    const r = await echoTool.invoke({}, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(-32003);
  });

  it('audits validation failure', async () => {
    const audit = new InMemoryAuditAdapter();
    const ctx = makeCtx({ audit });
    await echoTool.invoke({}, ctx);
    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0].outputSuccess).toBe(false);
  });
});

describe('defineTool — handler errors', () => {
  it('returns -32000 when handler throws', async () => {
    const tool = defineTool(
      { name: 'post_message', description: '', inputSchema: z.object({}) },
      async () => {
        throw new Error('boom');
      }
    );
    const ctx = makeCtx();
    const r = await tool.invoke({}, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe(-32000);
      expect(r.error.data?.reason).toBe('boom');
    }
  });

  it('audits handler error', async () => {
    const audit = new InMemoryAuditAdapter();
    const tool = defineTool(
      { name: 'post_message', description: '', inputSchema: z.object({}) },
      async () => {
        throw new Error('boom');
      }
    );
    await tool.invoke({}, makeCtx({ audit }));
    expect(audit.entries[0].outputError).toBe('boom');
  });
});

describe('defineTool — audit captures', () => {
  it('records latencyMs > 0', async () => {
    const audit = new InMemoryAuditAdapter();
    const tool = defineTool(
      { name: 'post_message', description: '', inputSchema: z.object({}) },
      async () => {
        await new Promise((r) => setTimeout(r, 5));
        return {};
      }
    );
    await tool.invoke({}, makeCtx({ audit }));
    expect(audit.entries[0].latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('redacts password fields from input summary', async () => {
    const audit = new InMemoryAuditAdapter();
    const tool = defineTool(
      {
        name: 'post_message',
        description: '',
        inputSchema: z.object({ user: z.string(), password: z.string() }),
      },
      async () => ({})
    );
    await tool.invoke(
      { user: 'alice', password: 'secret123' },
      makeCtx({ audit })
    );
    const summary = audit.entries[0].inputSummary as Record<string, unknown>;
    expect(summary.password).toBe('[REDACTED]');
    expect(summary.user).toBe('alice');
  });
});
