/**
 * MCP Tool handler framework.
 *
 * Source: docs/spec-v2/02-MCP-SERVER-CONTRACT.md §5
 *
 * `defineTool(spec, handler)` wraps a tool implementation with:
 *   1. Permission check (canInvokeTool from role contract)
 *   2. Input validation (Zod)
 *   3. Handler invocation
 *   4. Audit log entry (always written, even on failure)
 *   5. Standardized JSON-RPC error responses (-32001/-32003)
 */

import type { ZodSchema, z } from 'zod';
import { canInvokeTool, type RoleDefinition, type ParticipantType } from '../auth/roles';

// ────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────

export interface ToolSpec<Input> {
  name: string;
  description: string;
  inputSchema: ZodSchema<Input>;
}

export interface CallerContext {
  participantId: string;
  participantType: ParticipantType;
  /** Roles assigned to this participant for the project. */
  roleSlugs: readonly string[];
  /** Optional custom roles (project-defined). */
  customRoles?: readonly RoleDefinition[];
  /** Current project ID — handlers use for scoping. */
  projectId: string;
  /** Audit log writer (injectable for tests). */
  audit: AuditAdapter;
  /** Now() — injectable for tests. */
  now?: () => Date;
}

export interface AuditAdapter {
  write(entry: AuditEntry): Promise<void>;
}

export interface AuditEntry {
  timestamp: Date;
  projectId: string;
  participantId: string;
  participantType: ParticipantType;
  roleSlugs: readonly string[];
  toolName: string;
  inputSummary: unknown;
  outputSuccess: boolean;
  outputError?: string;
  latencyMs: number;
}

export interface ToolHandler<Input, Output> {
  (input: Input, ctx: CallerContext): Promise<Output>;
}

export interface ToolError {
  code: -32001 | -32003 | -32604 | -32000;
  message: string;
  data?: Record<string, unknown>;
}

export type ToolResult<Output> =
  | { ok: true; output: Output }
  | { ok: false; error: ToolError };

export interface Tool<Input = unknown, Output = unknown> {
  spec: ToolSpec<Input>;
  /** Wrapped handler — permission-checked + validated + audited. */
  invoke(rawInput: unknown, ctx: CallerContext): Promise<ToolResult<Output>>;
  /** Unwrapped handler — for advanced testing only. */
  rawHandler: ToolHandler<Input, Output>;
}

// ────────────────────────────────────────────────────────────────────
// Factory
// ────────────────────────────────────────────────────────────────────

export function defineTool<Input, Output>(
  spec: ToolSpec<Input>,
  handler: ToolHandler<Input, Output>
): Tool<Input, Output> {
  return {
    spec,
    rawHandler: handler,
    async invoke(rawInput, ctx) {
      const startedAt = Date.now();
      const now = ctx.now ?? (() => new Date());
      let success = false;
      let errorMsg: string | undefined;
      let safeInputSummary: unknown = null;

      try {
        // ── 1) Permission check ──
        const permCheck = canInvokeTool(
          ctx.participantType,
          ctx.roleSlugs,
          spec.name,
          ctx.customRoles ?? []
        );
        if (!permCheck.granted) {
          errorMsg = `Permission denied for tool "${spec.name}"`;
          return errResult({
            code: -32001,
            message: 'Permission denied',
            data: {
              tool: spec.name,
              reason: permCheck.reason,
              roleSlugs: ctx.roleSlugs,
            },
          });
        }

        // ── 2) Input validation ──
        const parsed = spec.inputSchema.safeParse(rawInput);
        if (!parsed.success) {
          errorMsg = 'Validation error';
          return errResult({
            code: -32003,
            message: 'Invalid input',
            data: { issues: parsed.error.flatten() },
          });
        }

        safeInputSummary = redactSensitive(parsed.data);

        // ── 3) Execute handler ──
        const output = await handler(parsed.data, ctx);
        success = true;
        return { ok: true, output };
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : String(err);
        return errResult({
          code: -32000,
          message: 'Tool execution failed',
          data: { reason: errorMsg },
        });
      } finally {
        // ── 4) Always audit ──
        try {
          await ctx.audit.write({
            timestamp: now(),
            projectId: ctx.projectId,
            participantId: ctx.participantId,
            participantType: ctx.participantType,
            roleSlugs: ctx.roleSlugs,
            toolName: spec.name,
            inputSummary: safeInputSummary,
            outputSuccess: success,
            outputError: errorMsg,
            latencyMs: Date.now() - startedAt,
          });
        } catch {
          // Don't let audit failure mask original error
        }
      }

      function errResult(error: ToolError): ToolResult<Output> {
        return { ok: false, error };
      }
    },
  };
}

// ────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────

const SENSITIVE_KEYS = ['password', 'token', 'api_key', 'apiKey', 'secret'];

function redactSensitive(input: unknown): unknown {
  if (input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) return input.map(redactSensitive);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEYS.some((s) => k.toLowerCase().includes(s.toLowerCase()))) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactSensitive(v);
    }
  }
  return out;
}

/** Adapter that captures audit entries in memory — for tests. */
export class InMemoryAuditAdapter implements AuditAdapter {
  entries: AuditEntry[] = [];
  async write(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
  }
}

export type ToolInput<T extends Tool> = T extends Tool<infer I, unknown> ? I : never;
export type ToolOutput<T extends Tool> = T extends Tool<unknown, infer O> ? O : never;

// Re-export for convenience
export type { ZodSchema, z };
