/**
 * Tool registry — all built-in MCP tools.
 *
 * Each tool factory takes a ToolStore (injected for testability).
 */

import type { ToolStore } from '../store';
import type { Tool } from '../tool';

import { buildCreateTaskTool } from './create-task';
import { buildStartTaskTool } from './start-task';
import { buildCompleteTaskTool } from './complete-task';
import { buildRecordMeasurementTool } from './record-measurement';
import { buildAcknowledgeViolationTool } from './acknowledge-violation';
import { buildPostAdviceTool } from './post-advice';

// Tool generics have Input in contravariant position. Cast through unknown
// is safe at the registry boundary because invoke() Zod-validates raw input.
type AnyTool = Tool<unknown, unknown>;

export function buildAllTools(store: ToolStore): AnyTool[] {
  return [
    buildCreateTaskTool(store) as unknown as AnyTool,
    buildStartTaskTool(store) as unknown as AnyTool,
    buildCompleteTaskTool(store) as unknown as AnyTool,
    buildRecordMeasurementTool(store) as unknown as AnyTool,
    buildAcknowledgeViolationTool(store) as unknown as AnyTool,
    buildPostAdviceTool(store) as unknown as AnyTool,
  ];
}

export type { Tool };
