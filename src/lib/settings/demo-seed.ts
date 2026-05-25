/**
 * Singleton demo seed for /settings/* tabs.
 */

import { InMemorySettingsStore } from './store';
import { keyPrefix } from '@/lib/auth/apikey';
import type { MemberRow, AgentRow, CustomRoleRow, WorkspaceMemberRow, AuditEntryView } from './types';

declare global {
  // eslint-disable-next-line no-var
  var __projectos_settings_store: InMemorySettingsStore | undefined;
}

const PROJ_ID = 'aa111111-bbbb-4ccc-9ddd-eeeeeeeeeeee';

function days(n: number): Date {
  return new Date(Date.now() - n * 86_400_000);
}

function makeStore(): InMemorySettingsStore {
  const store = new InMemorySettingsStore();

  const members: MemberRow[] = [
    {
      id: 'm1',
      email: 'khoah@example.com',
      displayName: 'Khoa',
      roles: ['admin', 'member'],
      status: 'online',
      joinedAt: days(90),
    },
    {
      id: 'm2',
      email: 'collaborator@example.com',
      displayName: 'Collaborator',
      roles: ['member'],
      status: 'idle',
      joinedAt: days(7),
    },
  ];

  const agents: AgentRow[] = [
    {
      id: 'a1',
      slug: 'pmo_claude_desktop',
      displayName: 'PMO Advisor (Claude Desktop)',
      vendor: 'anthropic',
      roles: ['pmo_advisor'],
      rolePrimaryFor: ['pmo_advisor'],
      apiKeyPrefix: keyPrefix('projectos_pat_demo000pmo1234567890abcdef0123456789abcdef0123456789'),
      status: 'connected',
      lastSeenAt: days(0.01),
      monthlyCostUsd: 0.30,
    },
    {
      id: 'a2',
      slug: 'qa_cursor',
      displayName: 'QA Reviewer (Cursor)',
      vendor: 'cursor',
      roles: ['qa_reviewer'],
      rolePrimaryFor: ['qa_reviewer'],
      apiKeyPrefix: keyPrefix('projectos_pat_demo000qa12345678901234567890abcdef0123456789abc'),
      status: 'idle',
      lastSeenAt: days(0.5),
      monthlyCostUsd: 0.12,
    },
    {
      id: 'a3',
      slug: 'architect_claude_code',
      displayName: 'Architect (Claude Code)',
      vendor: 'anthropic',
      roles: ['architect', 'code_reviewer'],
      rolePrimaryFor: ['architect'],
      apiKeyPrefix: keyPrefix('projectos_pat_demo000arch1234567890abcdef0123456789abcdef0123'),
      status: 'offline',
      lastSeenAt: days(2),
      monthlyCostUsd: 0,
    },
  ];

  const audit: AuditEntryView[] = [
    {
      id: 'au1',
      timestamp: days(0.01),
      actorName: 'PMO Advisor',
      actorEmoji: '🤖',
      toolName: 'post_advice',
      outputSuccess: true,
      latencyMs: 1240,
    },
    {
      id: 'au2',
      timestamp: days(0.02),
      actorName: 'PMO Advisor',
      actorEmoji: '🤖',
      toolName: 'propose_decision',
      outputSuccess: true,
      latencyMs: 230,
    },
    {
      id: 'au3',
      timestamp: days(0.03),
      actorName: 'Khoa',
      actorEmoji: '👤',
      toolName: 'post_message',
      outputSuccess: true,
      latencyMs: 12,
    },
    {
      id: 'au4',
      timestamp: days(0.5),
      actorName: 'QA Reviewer',
      actorEmoji: '🤖',
      toolName: 'record_measurement',
      outputSuccess: true,
      latencyMs: 89,
    },
    {
      id: 'au5',
      timestamp: days(1),
      actorName: 'QA Reviewer',
      actorEmoji: '🤖',
      toolName: 'write_document',
      outputSuccess: false,
      outputError: 'Permission denied: qa_reviewer lacks documents:write',
      latencyMs: 8,
    },
  ];

  const customRoles: CustomRoleRow[] = [
    {
      slug: 'cert_auditor',
      name: 'Certification Auditor',
      description: 'Manages EMC/safety certifications for ViPLC hardware',
      extendsRole: 'qa_reviewer',
      permissions: [
        'documents:read:docs/certifications/emc-report.md',
        'kpis:write',
      ],
      tools: ['record_measurement'],
      promptTemplate:
        'You are a certification auditor. Focus on EMC compliance, safety standards (IEC 61131-2), and test reports.',
      constraints: ['Only access docs/certifications/**'],
    },
    {
      slug: 'hardware_lead',
      name: 'Hardware Lead',
      description: 'PCB design and component selection for ViPLC',
      extendsRole: 'architect',
      permissions: ['tasks:create', 'kpis:write'],
      tools: ['create_task', 'record_measurement'],
      constraints: [],
    },
  ];

  store.__seed(PROJ_ID, {
    manifestText: SAMPLE_MANIFEST,
    members,
    agents,
    customRoles,
    audit,
  });

  // ── Workspace members ─────────────────────────────────────────
  const wsMembers: WorkspaceMemberRow[] = [
    {
      id: 'wsm-1',
      userId: 'dev-user-00000000-0000-4000-a000-000000000001',
      email: 'khoah@example.com',
      displayName: 'Khoa',
      role: 'owner',
      joinedAt: days(90),
    },
    {
      id: 'wsm-2',
      userId: 'user-00000000-0000-4000-a000-000000000002',
      email: 'collaborator@example.com',
      displayName: 'Collaborator',
      role: 'member',
      joinedAt: days(7),
    },
  ];
  store.__seedWorkspaceMembers('ws-personal', wsMembers);

  return store;
}

export function getSettingsStore(): InMemorySettingsStore {
  if (!globalThis.__projectos_settings_store) {
    globalThis.__projectos_settings_store = makeStore();
  }
  return globalThis.__projectos_settings_store;
}

export const DEMO_SETTINGS_PROJECT_ID = PROJ_ID;

const SAMPLE_MANIFEST = `version: 1

project:
  name: "ViPLC"
  description: "Make-in-Vietnam Industrial PLC"
  status: active
  icon: "⚙️"
  color: "#dc2626"
  timezone: "Asia/Ho_Chi_Minh"

participants:
  humans:
    - email: khoah@example.com
      display_name: "Khoa"
      roles: [admin, member]
  agents:
    - slug: pmo_claude_desktop
      display_name: "PMO Advisor (Claude Desktop)"
      vendor: anthropic
      roles: [pmo_advisor]
      role_primary_for: [pmo_advisor]

phases:
  - id: r1_foundation
    order: 1
    name: "R1: Foundation"
    status: completed
  - id: r2_protocols
    order: 2
    name: "R2: Protocols Core"
    status: active
    deliverable_criteria:
      required_task_tags: [protocol-core]
      coverage_min: 80

custom_roles:
  - slug: cert_auditor
    name: "Certification Auditor"
    description: "Manages EMC/safety certifications for ViPLC hardware"
    extends: qa_reviewer
    additional_permissions:
      - "documents:read:docs/certifications/emc-report.md"
      - kpis:write
    additional_tools:
      - record_measurement
    prompt_template: "You are a certification auditor. Focus on EMC compliance, safety standards (IEC 61131-2), and test reports."
    constraints:
      - "Only access docs/certifications/**"
  - slug: hardware_lead
    name: "Hardware Lead"
    description: "PCB design and component selection for ViPLC"
    extends: architect
    additional_permissions:
      - tasks:create
      - kpis:write
    additional_tools:
      - create_task
      - record_measurement

governance:
  wip_limits:
    default: 3
    by_role:
      admin: 5
      pmo_advisor: 1
  decision_latency:
    threshold_days: 7

kpis:
  - { name: spi, label: "Schedule Performance Index", target: ">=0.9", chart_type: line }
  - { name: cpi, label: "Cost Performance Index", target: ">=0.95", chart_type: line }
  - { name: test_coverage, label: "Test Coverage", unit: percent, target: ">=80", chart_type: line }
`;
