/**
 * SettingsStore — backing data for /settings/* tabs.
 *
 * V1B: InMemory. V2: bind to Drizzle.
 */

import type {
  MemberRow,
  AgentRow,
  RuleConfig,
  CustomRoleRow,
  WorkspaceMemberRow,
  AuditEntryView,
} from './types';

export interface CreateAgentInput {
  slug: string;
  displayName: string;
  vendor: string;
  roles: string[];
  rolePrimaryFor: string[];
}

export interface SettingsStore {
  // Workspace-scoped state
  listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMemberRow[]>;
  inviteWorkspaceMember(
    workspaceId: string,
    email: string,
    role: WorkspaceMemberRow['role']
  ): Promise<WorkspaceMemberRow>;
  removeWorkspaceMember(workspaceId: string, memberId: string): Promise<void>;

  // Project-scoped state
  getManifestText(projectId: string): Promise<string>;
  setManifestText(projectId: string, text: string): Promise<void>;

  listMembers(projectId: string): Promise<MemberRow[]>;
  inviteMember(projectId: string, email: string, roles: string[]): Promise<MemberRow>;

  listAgents(projectId: string): Promise<AgentRow[]>;
  createAgent(
    projectId: string,
    input: CreateAgentInput
  ): Promise<{ agent: AgentRow; rawApiKey: string }>;
  rotateAgentKey(
    projectId: string,
    agentId: string
  ): Promise<{ agent: AgentRow; rawApiKey: string }>;
  revokeAgent(projectId: string, agentId: string): Promise<void>;

  listCustomRoles(projectId: string): Promise<CustomRoleRow[]>;
  saveCustomRole(projectId: string, role: CustomRoleRow): Promise<CustomRoleRow>;
  deleteCustomRole(projectId: string, slug: string): Promise<void>;

  listRuleConfigs(projectId: string): Promise<RuleConfig[]>;
  updateRuleConfig(
    projectId: string,
    ruleId: RuleConfig['ruleId'],
    config: Record<string, unknown>,
    enabled?: boolean
  ): Promise<RuleConfig>;

  listAuditEntries(projectId: string, limit: number): Promise<AuditEntryView[]>;
}

import { generateApiKey, keyPrefix } from '@/lib/auth/apikey';

// ────────────────────────────────────────────────────────────────────
// InMemory implementation
// ────────────────────────────────────────────────────────────────────

interface PerProjectState {
  manifestText: string;
  members: MemberRow[];
  agents: AgentRow[];
  customRoles: CustomRoleRow[];
  ruleConfigs: RuleConfig[];
  audit: AuditEntryView[];
}

export class InMemorySettingsStore implements SettingsStore {
  private byProject = new Map<string, PerProjectState>();
  private workspaceMembers = new Map<string, WorkspaceMemberRow[]>();

  // ── Workspace members ──────────────────────────────────────────

  __seedWorkspaceMembers(workspaceId: string, members: WorkspaceMemberRow[]): void {
    this.workspaceMembers.set(workspaceId, [...members]);
  }

  async listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMemberRow[]> {
    return [...(this.workspaceMembers.get(workspaceId) ?? [])];
  }

  async inviteWorkspaceMember(
    workspaceId: string,
    email: string,
    role: WorkspaceMemberRow['role']
  ): Promise<WorkspaceMemberRow> {
    const members = this.workspaceMembers.get(workspaceId) ?? [];
    if (members.some((m) => m.email === email)) {
      throw new Error(`Member "${email}" already exists in this workspace`);
    }
    const member: WorkspaceMemberRow = {
      id: cryptoRandomId(),
      userId: cryptoRandomId(),
      email,
      displayName: email.split('@')[0],
      role,
      joinedAt: new Date(),
    };
    members.push(member);
    this.workspaceMembers.set(workspaceId, members);
    return member;
  }

  async removeWorkspaceMember(workspaceId: string, memberId: string): Promise<void> {
    const members = this.workspaceMembers.get(workspaceId) ?? [];
    this.workspaceMembers.set(
      workspaceId,
      members.filter((m) => m.id !== memberId)
    );
  }

  // ── Project-scoped ─────────────────────────────────────────────

  private ensure(projectId: string): PerProjectState {
    let s = this.byProject.get(projectId);
    if (!s) {
      s = {
        manifestText: '',
        members: [],
        agents: [],
        customRoles: [],
        ruleConfigs: DEFAULT_RULE_CONFIGS(),
        audit: [],
      };
      this.byProject.set(projectId, s);
    }
    return s;
  }

  __seed(projectId: string, state: Partial<PerProjectState>): void {
    const s = this.ensure(projectId);
    Object.assign(s, state);
  }

  async getManifestText(projectId: string): Promise<string> {
    return this.ensure(projectId).manifestText;
  }
  async setManifestText(projectId: string, text: string): Promise<void> {
    this.ensure(projectId).manifestText = text;
  }

  async listMembers(projectId: string): Promise<MemberRow[]> {
    return [...this.ensure(projectId).members];
  }

  async inviteMember(
    projectId: string,
    email: string,
    roles: string[]
  ): Promise<MemberRow> {
    const s = this.ensure(projectId);
    const member: MemberRow = {
      id: cryptoRandomId(),
      email,
      displayName: email.split('@')[0],
      roles,
      status: 'offline',
      joinedAt: new Date(),
    };
    s.members.push(member);
    return member;
  }

  async listAgents(projectId: string): Promise<AgentRow[]> {
    return [...this.ensure(projectId).agents];
  }

  async createAgent(
    projectId: string,
    input: CreateAgentInput
  ): Promise<{ agent: AgentRow; rawApiKey: string }> {
    const s = this.ensure(projectId);
    if (s.agents.some((a) => a.slug === input.slug)) {
      throw new Error(`Agent slug "${input.slug}" already exists`);
    }
    const rawApiKey = generateApiKey();
    const agent: AgentRow = {
      id: cryptoRandomId(),
      slug: input.slug,
      displayName: input.displayName,
      vendor: input.vendor,
      roles: input.roles,
      rolePrimaryFor: input.rolePrimaryFor,
      apiKeyPrefix: keyPrefix(rawApiKey),
      status: 'offline',
      lastSeenAt: null,
      monthlyCostUsd: 0,
    };
    s.agents.push(agent);
    return { agent, rawApiKey };
  }

  async rotateAgentKey(
    projectId: string,
    agentId: string
  ): Promise<{ agent: AgentRow; rawApiKey: string }> {
    const s = this.ensure(projectId);
    const agent = s.agents.find((a) => a.id === agentId);
    if (!agent) throw new Error('agent not found');
    const rawApiKey = generateApiKey();
    agent.apiKeyPrefix = keyPrefix(rawApiKey);
    return { agent, rawApiKey };
  }

  async revokeAgent(projectId: string, agentId: string): Promise<void> {
    const s = this.ensure(projectId);
    s.agents = s.agents.filter((a) => a.id !== agentId);
  }

  async listCustomRoles(projectId: string): Promise<CustomRoleRow[]> {
    return [...this.ensure(projectId).customRoles];
  }

  async saveCustomRole(
    projectId: string,
    role: CustomRoleRow
  ): Promise<CustomRoleRow> {
    const s = this.ensure(projectId);
    const idx = s.customRoles.findIndex((r) => r.slug === role.slug);
    if (idx >= 0) {
      s.customRoles[idx] = { ...role };
    } else {
      s.customRoles.push({ ...role });
    }
    return role;
  }

  async deleteCustomRole(projectId: string, slug: string): Promise<void> {
    const s = this.ensure(projectId);
    s.customRoles = s.customRoles.filter((r) => r.slug !== slug);
  }

  async listRuleConfigs(projectId: string): Promise<RuleConfig[]> {
    return [...this.ensure(projectId).ruleConfigs];
  }

  async updateRuleConfig(
    projectId: string,
    ruleId: RuleConfig['ruleId'],
    config: Record<string, unknown>,
    enabled?: boolean
  ): Promise<RuleConfig> {
    const s = this.ensure(projectId);
    const rc = s.ruleConfigs.find((r) => r.ruleId === ruleId);
    if (!rc) throw new Error('rule not found');
    rc.config = { ...rc.config, ...config };
    if (enabled !== undefined) rc.enabled = enabled;
    return rc;
  }

  async listAuditEntries(
    projectId: string,
    limit: number
  ): Promise<AuditEntryView[]> {
    const s = this.ensure(projectId);
    return [...s.audit]
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }
}

function cryptoRandomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function DEFAULT_RULE_CONFIGS(): RuleConfig[] {
  return [
    {
      ruleId: 'phase_gate',
      enabled: true,
      config: {},
    },
    {
      ruleId: 'wip_limit',
      enabled: true,
      config: { default: 3, byRole: { admin: 5, pmo_advisor: 1 } },
    },
    {
      ruleId: 'decision_latency',
      enabled: true,
      config: { thresholdDays: 7 },
    },
    {
      ruleId: 'output_activity',
      enabled: true,
      config: { window: '7d', minDeliverables: 1 },
    },
    {
      ruleId: 'lead_measure',
      enabled: true,
      config: { requireDataAfterPhaseDays: 7 },
    },
  ];
}
