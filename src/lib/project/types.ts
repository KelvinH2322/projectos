/**
 * Project view domain types (Vòng 1B Tuần 5).
 *
 * Aligned with DB schema (05-DATABASE-SCHEMA.md) but kept slim — only the
 * fields UI actually needs. When DB is wired, the same shape is returned
 * from queries.
 */

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'cancelled' | 'blocked';
export type PhaseStatus = 'planned' | 'active' | 'transitioning' | 'completed';
export type DecisionStatus =
  | 'proposed'
  | 'voting'
  | 'accepted'
  | 'rejected'
  | 'deprecated'
  | 'superseded';
export type ViolationSeverity = 'info' | 'warning' | 'critical';

export interface Workspace {
  id: string;
  slug: string;
  name: string;
  description?: string;
  iconEmoji?: string;
}

export type ProjectStatus = 'active' | 'paused' | 'archived';

export interface ProjectSummary {
  id: string;
  workspaceId: string;
  slug: string;
  name: string;
  description?: string;
  iconEmoji?: string;
  colorHex?: string;
  status: ProjectStatus;
  startDate?: Date;
  endDate?: Date;
  currentPhaseId?: string;
}

export interface Phase {
  id: string;
  projectId: string;
  order: number;
  name: string;
  status: PhaseStatus;
  startedAt: Date | null;
  completedAt: Date | null;
  targetCompletion?: Date | null;
}

export interface Task {
  id: string;
  projectId: string;
  taskKey: string;
  title: string;
  status: TaskStatus;
  assigneeName?: string;
  phaseId?: string | null;
  tags: string[];
  isDeliverable: boolean;
  createdAt: Date;
}

export interface Decision {
  id: string;
  projectId: string;
  adrNumber: number;
  title: string;
  status: DecisionStatus;
  context?: string;
  decision: string;
  rationale?: string;
  alternatives: Array<{
    option: string;
    pros: string[];
    cons: string[];
  }>;
  approvers: Array<{
    name: string;
    type: 'human' | 'agent';
    vote: 'approve' | 'reject' | 'abstain' | 'pending';
    comment?: string;
  }>;
  proposedBy?: string;
  createdAt: Date;
}

export interface ActiveViolation {
  id: string;
  ruleId: string;
  severity: ViolationSeverity;
  message: string;
  firstDetectedAt: Date;
}

export interface KpiPoint {
  metricName: string;
  value: number;
  timestamp: Date;
  unit?: string;
}

export interface KpiDef {
  name: string;
  label: string;
  unit?: string;
  target?: string;
  chartType: 'line' | 'bar' | 'gauge';
}

export interface DocNode {
  path: string;
  kind: 'file' | 'dir';
  title?: string;
  lastModified?: Date;
  children?: DocNode[];
}

export interface DocContent {
  path: string;
  title: string;
  content: string;
  lastModified: Date;
}

export interface ActivityEvent {
  id: string;
  type: string;
  actorName?: string;
  actorEmoji?: string;
  message: string;
  createdAt: Date;
}
