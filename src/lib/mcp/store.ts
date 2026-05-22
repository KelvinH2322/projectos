/**
 * MCP Tool Store — DB-agnostic interface used by tool handlers.
 *
 * Production: bind to Drizzle queries (Vòng 1B).
 * Tests: inject in-memory stubs.
 *
 * Each tool calls methods on this store; the store handles persistence.
 */

import type { TaskStatus, Severity } from '@/lib/governance/types';

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description?: string;
  phaseId?: string;
  assigneeId?: string;
  isDeliverable?: boolean;
  tags?: string[];
  createdById: string;
}

export interface TaskRow {
  id: string;
  projectId: string;
  phaseId: string | null;
  assigneeId: string | null;
  title: string;
  status: TaskStatus;
  isDeliverable: boolean;
  tags: string[];
}

export interface RecordMeasurementInput {
  projectId: string;
  metricName: string;
  value: number;
  unit?: string;
  recordedById: string;
  timestamp?: Date;
}

export interface AcknowledgeViolationInput {
  violationId: string;
  ackById: string;
  reason: string;
  snoozeUntil: Date;
}

export interface PostAdviceInput {
  projectId: string;
  violationId: string;
  severity: Severity;
  rootCause: string;
  options: Array<{
    option: string;
    pros: string[];
    cons: string[];
    effort: 'low' | 'medium' | 'high';
  }>;
  recommendedOptionIndex: number;
  rationale: string;
  references?: string[];
  postedById: string;
}

export interface ToolStore {
  // Tasks
  createTask(input: CreateTaskInput): Promise<TaskRow>;
  getTask(id: string): Promise<TaskRow | null>;
  startTask(taskId: string, by: string, at?: Date): Promise<TaskRow>;
  completeTask(
    taskId: string,
    by: string,
    deliverableRefs?: string[],
    at?: Date
  ): Promise<TaskRow>;

  // Measurements
  recordMeasurement(input: RecordMeasurementInput): Promise<{ id: string }>;

  // Violations
  acknowledgeViolation(
    input: AcknowledgeViolationInput
  ): Promise<{ id: string }>;
  hasViolation(violationId: string): Promise<boolean>;

  // Advice (posted as event)
  postAdvice(input: PostAdviceInput): Promise<{ id: string }>;
}

/**
 * In-memory store for tests. Production binds Drizzle queries.
 */
export class InMemoryToolStore implements ToolStore {
  tasks = new Map<string, TaskRow>();
  measurements: Array<RecordMeasurementInput & { id: string }> = [];
  acknowledgments: Array<AcknowledgeViolationInput & { id: string }> = [];
  advices: Array<PostAdviceInput & { id: string }> = [];
  violationsById = new Set<string>();

  private nextId(_prefix: string): string {
    // Use real UUIDs so tool schemas (Zod uuid()) validate
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    // Fallback for environments without crypto.randomUUID
    const bytes = Array.from({ length: 16 }, () =>
      Math.floor(Math.random() * 256)
    );
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }

  async createTask(input: CreateTaskInput): Promise<TaskRow> {
    const id = this.nextId('task');
    const row: TaskRow = {
      id,
      projectId: input.projectId,
      phaseId: input.phaseId ?? null,
      assigneeId: input.assigneeId ?? null,
      title: input.title,
      status: 'todo',
      isDeliverable: input.isDeliverable ?? false,
      tags: input.tags ?? [],
    };
    this.tasks.set(id, row);
    return row;
  }

  async getTask(id: string): Promise<TaskRow | null> {
    return this.tasks.get(id) ?? null;
  }

  async startTask(taskId: string, _by: string): Promise<TaskRow> {
    const t = this.tasks.get(taskId);
    if (!t) throw new Error(`Task ${taskId} not found`);
    if (t.status !== 'todo' && t.status !== 'blocked') {
      throw new Error(`Task ${taskId} is "${t.status}", cannot start`);
    }
    t.status = 'in_progress';
    return t;
  }

  async completeTask(taskId: string, _by: string): Promise<TaskRow> {
    const t = this.tasks.get(taskId);
    if (!t) throw new Error(`Task ${taskId} not found`);
    if (t.status === 'done' || t.status === 'cancelled') {
      throw new Error(`Task ${taskId} already terminal: "${t.status}"`);
    }
    t.status = 'done';
    return t;
  }

  async recordMeasurement(
    input: RecordMeasurementInput
  ): Promise<{ id: string }> {
    const id = this.nextId('meas');
    this.measurements.push({ ...input, id });
    return { id };
  }

  async acknowledgeViolation(
    input: AcknowledgeViolationInput
  ): Promise<{ id: string }> {
    if (!this.violationsById.has(input.violationId)) {
      throw new Error(`Violation ${input.violationId} not found`);
    }
    const id = this.nextId('ack');
    this.acknowledgments.push({ ...input, id });
    return { id };
  }

  async hasViolation(violationId: string): Promise<boolean> {
    return this.violationsById.has(violationId);
  }

  async postAdvice(input: PostAdviceInput): Promise<{ id: string }> {
    const id = this.nextId('adv');
    this.advices.push({ ...input, id });
    return { id };
  }

  // Test helpers
  seedViolation(id: string): void {
    this.violationsById.add(id);
  }
}
