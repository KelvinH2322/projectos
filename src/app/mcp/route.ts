/**
 * MCP Streamable HTTP Transport — Next.js API Route.
 *
 * POST /mcp  — JSON-RPC requests (tool calls, resource reads, etc.)
 * GET  /mcp  — SSE stream for server-initiated notifications
 * DELETE /mcp — Close a session
 *
 * Uses the Web Standard transport from @modelcontextprotocol/sdk
 * which is compatible with Next.js App Router (Request/Response API).
 *
 * Auth: Bearer token in Authorization header (API key or OAuth access token).
 *
 * Reference: docs/spec-v2/02-MCP-SERVER-CONTRACT.md
 */

import { NextResponse } from 'next/server';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  WebStandardStreamableHTTPServerTransport,
} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { ToolRegistry, dispatchTool } from '@/lib/mcp/dispatcher';
import { buildAllTools } from '@/lib/mcp/tools';
import { InMemoryToolStore } from '@/lib/mcp/store';
import { InMemoryAuditAdapter } from '@/lib/mcp/tool';
import { authenticateMcpRequest, type McpIdentity } from '@/lib/mcp/auth';
import type { CallerContext } from '@/lib/mcp/tool';

/**
 * Create an MCP Server instance for a given identity.
 * Each authenticated session gets its own server + tool set.
 */
function createServerForIdentity(identity: McpIdentity) {
  const server = new Server(
    { name: 'projectos', version: '0.1.0' },
    {
      capabilities: {
        resources: { subscribe: true, listChanged: true },
        tools: { listChanged: true },
        prompts: { listChanged: true },
        logging: {},
      },
    }
  );

  const store = new InMemoryToolStore();
  const registry = new ToolRegistry().registerAll(buildAllTools(store));
  const audit = new InMemoryAuditAdapter();

  function buildCallerContext(): CallerContext {
    return {
      participantId: identity.id,
      participantType: identity.type,
      roleSlugs: identity.roleSlugs,
      projectId: identity.projectIds[0] ?? 'default',
      audit,
    };
  }

  // ── tools/list ───
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: registry.list().map((t) => ({
      name: t.spec.name,
      description: t.spec.description,
      inputSchema: { type: 'object' as const, additionalProperties: true },
    })),
  }));

  // ── tools/call ───
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args } = req.params;
    const result = await dispatchTool(registry, name, args, buildCallerContext());
    if (result.ok) {
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result.output) }],
      };
    }
    throw new Error(
      `${result.error?.message ?? 'Tool failed'} (code ${result.error?.code})`
    );
  });

  return server;
}

// ── Session management ────────────────────────────────────────────

// Map of sessionId → { transport, server, identity }
const sessions = new Map<string, {
  transport: WebStandardStreamableHTTPServerTransport;
  server: Server;
  identity: McpIdentity;
}>();

function createSession(identity: McpIdentity) {
  const server = createServerForIdentity(identity);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: () => crypto.randomUUID(),
    onsessioninitialized: (sessionId) => {
      sessions.set(sessionId, { transport, server, identity });
    },
    onsessionclosed: (sessionId) => {
      sessions.delete(sessionId);
    },
    enableJsonResponse: true,
  });

  server.connect(transport);
  return { transport, server };
}

// ── Route handlers ────────────────────────────────────────────────

export async function POST(request: Request) {
  // Authenticate
  const identity = await authenticateMcpRequest(request);
  if (!identity) {
    return NextResponse.json(
      { jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized: invalid or missing Bearer token' } },
      { status: 401 }
    );
  }

  // Check for existing session
  const sessionId = request.headers.get('mcp-session-id');
  if (sessionId && sessions.has(sessionId)) {
    const session = sessions.get(sessionId)!;
    return session.transport.handleRequest(request);
  }

  // New session (initialization request)
  const { transport } = createSession(identity);
  return transport.handleRequest(request);
}

export async function GET(request: Request) {
  const sessionId = request.headers.get('mcp-session-id');
  if (!sessionId || !sessions.has(sessionId)) {
    return NextResponse.json(
      { jsonrpc: '2.0', error: { code: -32000, message: 'No active session. Send a POST first.' } },
      { status: 400 }
    );
  }

  const session = sessions.get(sessionId)!;
  return session.transport.handleRequest(request);
}

export async function DELETE(request: Request) {
  const sessionId = request.headers.get('mcp-session-id');
  if (!sessionId || !sessions.has(sessionId)) {
    return new NextResponse(null, { status: 204 });
  }

  const session = sessions.get(sessionId)!;
  await session.transport.close();
  sessions.delete(sessionId);
  return new NextResponse(null, { status: 204 });
}
