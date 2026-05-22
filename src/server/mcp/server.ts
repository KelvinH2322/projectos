/**
 * MCP Server skeleton.
 *
 * Vòng 1A: type-check only. Vòng 1B wires SDK to transport + DB.
 *
 * Reference: docs/spec-v2/02-MCP-SERVER-CONTRACT.md
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { ToolRegistry, dispatchTool } from '@/lib/mcp/dispatcher';
import { buildAllTools } from '@/lib/mcp/tools';
import { InMemoryToolStore } from '@/lib/mcp/store';
import { InMemoryAuditAdapter } from '@/lib/mcp/tool';
import type { CallerContext } from '@/lib/mcp/tool';

export interface ServerSession {
  participant: {
    id: string;
    type: 'human' | 'agent';
    displayName: string;
  };
  projectId: string;
  roleSlugs: readonly string[];
}

/**
 * Create an MCP Server with ProjectOS tools registered.
 *
 * V1A skeleton: uses in-memory store + audit. Production wires Drizzle.
 */
export function createMcpServer(opts: {
  session: ServerSession;
  store?: import('@/lib/mcp/store').ToolStore;
}) {
  const server = new Server(
    {
      name: 'projectos',
      version: '0.1.0',
    },
    {
      capabilities: {
        resources: { subscribe: true, listChanged: true },
        tools: { listChanged: true },
        prompts: { listChanged: true },
        logging: {},
      },
    }
  );

  const store = opts.store ?? new InMemoryToolStore();
  const registry = new ToolRegistry().registerAll(buildAllTools(store));
  const audit = new InMemoryAuditAdapter();

  function buildCallerContext(): CallerContext {
    return {
      participantId: opts.session.participant.id,
      participantType: opts.session.participant.type,
      roleSlugs: opts.session.roleSlugs,
      projectId: opts.session.projectId,
      audit,
    };
  }

  // ─── tools/list ───
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: registry.list().map((t) => ({
        name: t.spec.name,
        description: t.spec.description,
        // inputSchema would come from Zod-to-JSON-Schema conversion (V1B)
        inputSchema: { type: 'object' as const, additionalProperties: true },
      })),
    };
  });

  // ─── tools/call ───
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args } = req.params;
    const result = await dispatchTool(
      registry,
      name,
      args,
      buildCallerContext()
    );
    if (result.ok) {
      return {
        content: [
          { type: 'text' as const, text: JSON.stringify(result.output) },
        ],
      };
    }
    // MCP error → throw to let SDK format JSON-RPC error
    throw new Error(
      `${result.error?.message ?? 'Tool failed'} (code ${result.error?.code})`
    );
  });

  return { server, registry, store, audit };
}

export type McpServerBundle = ReturnType<typeof createMcpServer>;
