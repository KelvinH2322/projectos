/**
 * MCP Tool Dispatcher.
 *
 * Given a tool registry (Map<name, Tool>), dispatch by name with permission +
 * validation + audit logging via `defineTool` wrapper.
 *
 * Returns standard JSON-RPC error envelope on unknown tool.
 */

import type { CallerContext, Tool, ToolResult } from './tool';

// Registry accepts any Tool — Input/Output specifics validated at invoke time.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTool = Tool<any, any>;

export class ToolRegistry {
  private map = new Map<string, AnyTool>();

  register(tool: AnyTool): this {
    if (this.map.has(tool.spec.name)) {
      throw new Error(`Duplicate tool registration: "${tool.spec.name}"`);
    }
    this.map.set(tool.spec.name, tool);
    return this;
  }

  registerAll(tools: readonly AnyTool[]): this {
    for (const t of tools) this.register(t);
    return this;
  }

  get(name: string): AnyTool | undefined {
    return this.map.get(name);
  }

  /** List names of all registered tools (for MCP tools/list). */
  names(): string[] {
    return [...this.map.keys()];
  }

  list(): AnyTool[] {
    return [...this.map.values()];
  }

  /**
   * MCP tools/list response format.
   * Each entry: { name, description, inputSchema (JSON Schema-like) }
   */
  describe(): Array<{ name: string; description: string }> {
    return this.list().map((t) => ({
      name: t.spec.name,
      description: t.spec.description,
    }));
  }

  size(): number {
    return this.map.size;
  }
}

export interface DispatchResult {
  ok: boolean;
  output?: unknown;
  error?: {
    code: number;
    message: string;
    data?: Record<string, unknown>;
  };
}

/**
 * Dispatch a tool call by name. Returns:
 *   - { ok: true, output } on success
 *   - { ok: false, error: { code, message, data } } on:
 *       -32601 unknown tool
 *       -32001 permission denied
 *       -32003 validation error
 *       -32000 handler error
 */
export async function dispatchTool(
  registry: ToolRegistry,
  toolName: string,
  rawInput: unknown,
  ctx: CallerContext
): Promise<DispatchResult> {
  const tool = registry.get(toolName);
  if (!tool) {
    return {
      ok: false,
      error: {
        code: -32601,
        message: 'Method not found',
        data: { tool: toolName },
      },
    };
  }

  const result: ToolResult<unknown> = await tool.invoke(rawInput, ctx);
  if (result.ok) {
    return { ok: true, output: result.output };
  }
  return {
    ok: false,
    error: {
      code: result.error.code,
      message: result.error.message,
      data: result.error.data,
    },
  };
}
