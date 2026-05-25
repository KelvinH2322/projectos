/**
 * Settings view domain types (Vòng 1B Tuần 6).
 */

export interface MemberRow {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  status: 'online' | 'offline' | 'idle';
  joinedAt: Date;
}

export interface AgentRow {
  id: string;
  slug: string;
  displayName: string;
  vendor: string;
  roles: string[];
  rolePrimaryFor: string[];
  apiKeyPrefix: string;
  status: 'connected' | 'idle' | 'offline';
  lastSeenAt: Date | null;
  monthlyCostUsd: number;
}

export interface RuleConfig {
  ruleId: 'phase_gate' | 'wip_limit' | 'decision_latency' | 'output_activity' | 'lead_measure';
  enabled: boolean;
  config: Record<string, unknown>;
}

export interface CustomRoleRow {
  slug: string;
  name: string;
  description?: string;
  extendsRole?: string;
  permissions: string[];
  tools: string[];
  promptTemplate?: string;
  constraints: string[];
}

export interface WorkspaceMemberRow {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt: Date;
}

export interface AuditEntryView {
  id: string;
  timestamp: Date;
  actorName: string;
  actorEmoji: string;
  toolName: string;
  outputSuccess: boolean;
  latencyMs: number;
  outputError?: string;
}
