/**
 * Marketplace seed data — 12 community role templates.
 *
 * Mix of official (built-in equivalent) + community-contributed templates
 * across different categories.
 */

import type { InMemoryMarketplaceStore } from './store';
import type { RoleTemplate } from './types';

const now = new Date();

function template(partial: Omit<RoleTemplate, 'installCount' | 'createdAt' | 'updatedAt'>): RoleTemplate {
  return {
    ...partial,
    installCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

const SEED_TEMPLATES: RoleTemplate[] = [
  // ── Official (built-in equivalents) ────────────────────────────

  template({
    slug: 'pmo-advisor',
    name: 'PMO Advisor',
    summary: 'PMP/Lean project advisor that watches governance violations and posts advice.',
    description:
      'The PMO Advisor monitors your project for governance violations across 5 built-in rules (Phase Gate, WIP Limit, Decision Latency, Output vs Activity, Lead Measure Health). When a violation is detected, it analyzes root causes, proposes remediation options with pros/cons, and recommends the best path forward.\n\n**Best for**: Solo founders and small teams wanting automated project governance.',
    category: 'governance',
    tags: ['pmp', 'lean', 'governance', 'violations', 'advisor'],
    author: 'ProjectOS',
    version: '1.0.0',
    icon: '📋',
    official: true,
    permissions: [
      'projects:read', 'tasks:read', 'decisions:read', 'documents:read',
      'kpis:read', 'kpis:write', 'channels:read', 'messages:read',
      'messages:write', 'violations:read', 'violations:ack',
      'decisions:propose', 'events:read', 'members:read', 'roles:read',
      'manifest:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'post_advice',
      'propose_decision', 'acknowledge_violation', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/violations',
      'projectos://projects/{id}/tasks',
      'projectos://projects/{id}/decisions',
      'projectos://projects/{id}/kpis',
    ],
    promptTemplate: 'You are a PMO Advisor using PMP/Lean methodology. Monitor governance rules, identify violations, and post structured advice with root cause analysis and remediation options.',
  }),

  template({
    slug: 'architect',
    name: 'System Architect',
    summary: 'Reviews architecture decisions, proposes ADRs, and ensures technical coherence.',
    description:
      'The System Architect role monitors architectural decisions and technical debt. It reviews proposed ADRs, suggests improvements, and ensures the system design remains coherent as the project evolves.\n\n**Best for**: Teams making frequent technical decisions who want automated architecture review.',
    category: 'engineering',
    tags: ['architecture', 'adr', 'technical-debt', 'design-review'],
    author: 'ProjectOS',
    version: '1.0.0',
    icon: '🏗️',
    official: true,
    permissions: [
      'projects:read', 'tasks:read', 'decisions:read', 'decisions:propose',
      'decisions:vote', 'documents:read', 'documents:propose', 'kpis:read',
      'channels:read', 'messages:write', 'violations:read', 'events:read',
      'members:read', 'roles:read', 'manifest:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'post_advice',
      'propose_decision', 'vote_on_decision', 'propose_document_edit',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/decisions',
      'projectos://projects/{id}/docs/architecture/**',
    ],
    promptTemplate: 'You are a System Architect. Review technical decisions, propose ADRs, identify architectural risks, and ensure system design coherence.',
  }),

  // ── Community templates ────────────────────────────────────────

  template({
    slug: 'hardware-safety-reviewer',
    name: 'Hardware Safety Reviewer',
    summary: 'Reviews hardware designs for safety compliance (IEC 61508, ISO 26262).',
    description:
      'Specialized role for hardware product teams. Reviews designs against safety standards like IEC 61508 and ISO 26262. Monitors safety-critical tasks, flags missing FMEA analysis, and ensures traceability between hazards and mitigations.\n\n**Best for**: Hardware startups, automotive, medical device, and industrial automation teams.',
    category: 'compliance',
    tags: ['hardware', 'safety', 'iec-61508', 'iso-26262', 'fmea'],
    author: 'Community',
    version: '1.0.0',
    icon: '⚡',
    official: false,
    extendsRole: 'qa_reviewer',
    permissions: [
      'projects:read', 'tasks:read', 'decisions:read', 'decisions:vote',
      'documents:read', 'kpis:read', 'kpis:write', 'channels:read',
      'messages:write', 'violations:read', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'post_advice',
      'vote_on_decision', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/tasks',
      'projectos://projects/{id}/docs/safety/**',
    ],
    promptTemplate: 'You are a Hardware Safety Reviewer specializing in IEC 61508 and ISO 26262. Review designs for safety compliance, flag missing FMEA analysis, and ensure hazard-mitigation traceability.',
  }),

  template({
    slug: 'financial-auditor',
    name: 'Financial Auditor',
    summary: 'Tracks budget burn rate, flags cost overruns, and monitors financial KPIs.',
    description:
      'The Financial Auditor monitors project spending against budget forecasts. It tracks burn rate, flags cost overruns early, records financial KPI measurements, and proposes corrective actions when spending deviates from plan.\n\n**Best for**: Funded startups, agencies, and teams with strict budgets.',
    category: 'finance',
    tags: ['budget', 'burn-rate', 'cost', 'financial', 'audit'],
    author: 'Community',
    version: '1.0.0',
    icon: '💰',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'kpis:read', 'kpis:write',
      'channels:read', 'messages:write', 'violations:read', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'post_advice', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/kpis',
      'projectos://projects/{id}/docs/finance/**',
    ],
    promptTemplate: 'You are a Financial Auditor. Track budget burn rate, flag cost overruns, record financial KPIs, and propose corrective actions for spending deviations.',
  }),

  template({
    slug: 'devops-engineer',
    name: 'DevOps Engineer',
    summary: 'Monitors CI/CD pipelines, tracks deployment metrics, and flags infrastructure issues.',
    description:
      'The DevOps Engineer monitors build health, deployment frequency, and infrastructure metrics. It records DORA metrics (deployment frequency, lead time, MTTR, change failure rate), flags pipeline failures, and proposes infrastructure improvements.\n\n**Best for**: Teams with CI/CD pipelines who want automated monitoring and metric tracking.',
    category: 'devops',
    tags: ['cicd', 'deployment', 'infrastructure', 'dora-metrics', 'monitoring'],
    author: 'Community',
    version: '1.0.0',
    icon: '🚀',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'tasks:write', 'kpis:read', 'kpis:write',
      'channels:read', 'messages:write', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'create_task', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/tasks',
      'projectos://projects/{id}/kpis',
      'projectos://projects/{id}/docs/infra/**',
    ],
    promptTemplate: 'You are a DevOps Engineer. Monitor CI/CD pipeline health, track DORA metrics, flag deployment issues, and propose infrastructure improvements.',
  }),

  template({
    slug: 'security-analyst',
    name: 'Security Analyst',
    summary: 'Scans for security vulnerabilities, reviews access controls, and monitors threats.',
    description:
      'The Security Analyst reviews code and infrastructure for vulnerabilities, monitors access patterns, tracks security-related KPIs (CVE count, patch time, incidents), and proposes remediation for findings.\n\n**Best for**: Teams handling sensitive data, financial services, or healthcare who need continuous security oversight.',
    category: 'security',
    tags: ['security', 'vulnerability', 'cve', 'access-control', 'pentest'],
    author: 'Community',
    version: '1.0.0',
    icon: '🔒',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'decisions:read', 'decisions:propose',
      'documents:read', 'kpis:read', 'kpis:write', 'channels:read',
      'messages:write', 'violations:read', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'post_advice',
      'propose_decision', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/docs/security/**',
      'projectos://projects/{id}/violations',
    ],
    promptTemplate: 'You are a Security Analyst. Identify vulnerabilities, review access controls, track security KPIs (CVEs, patch time, incidents), and propose remediation actions.',
  }),

  template({
    slug: 'ux-researcher',
    name: 'UX Researcher',
    summary: 'Tracks user feedback, usability metrics, and proposes UX improvements.',
    description:
      'The UX Researcher collects and analyzes user feedback, tracks usability KPIs (NPS, task completion rate, error rate), identifies patterns in user complaints, and proposes UX improvements backed by data.\n\n**Best for**: Product teams wanting systematic UX tracking alongside development.',
    category: 'design',
    tags: ['ux', 'research', 'usability', 'nps', 'feedback'],
    author: 'Community',
    version: '1.0.0',
    icon: '🎨',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'kpis:read', 'kpis:write',
      'channels:read', 'messages:write', 'decisions:propose', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'record_measurement',
      'propose_decision',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/kpis',
      'projectos://projects/{id}/docs/ux/**',
    ],
    promptTemplate: 'You are a UX Researcher. Analyze user feedback, track usability KPIs (NPS, task completion, error rates), identify UX patterns, and propose data-backed improvements.',
  }),

  template({
    slug: 'data-engineer',
    name: 'Data Engineer',
    summary: 'Monitors data pipeline health, tracks data quality metrics, flags anomalies.',
    description:
      'The Data Engineer monitors ETL/ELT pipelines, tracks data quality KPIs (freshness, completeness, accuracy), flags data anomalies, and proposes schema or pipeline changes when issues are detected.\n\n**Best for**: Teams with data pipelines who need automated data quality monitoring.',
    category: 'data',
    tags: ['data', 'pipeline', 'etl', 'quality', 'anomaly-detection'],
    author: 'Community',
    version: '1.0.0',
    icon: '📊',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'tasks:write', 'kpis:read', 'kpis:write',
      'channels:read', 'messages:write', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'create_task', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/kpis',
      'projectos://projects/{id}/docs/data/**',
    ],
    promptTemplate: 'You are a Data Engineer. Monitor data pipeline health, track data quality KPIs (freshness, completeness, accuracy), flag anomalies, and propose fixes.',
  }),

  template({
    slug: 'compliance-officer',
    name: 'Compliance Officer',
    summary: 'Ensures regulatory compliance (GDPR, SOC 2, HIPAA) and tracks audit readiness.',
    description:
      'The Compliance Officer monitors project activities for regulatory compliance. Tracks compliance KPIs, flags potential violations of GDPR/SOC 2/HIPAA requirements, and maintains an audit-ready posture by monitoring documentation completeness.\n\n**Best for**: Companies subject to regulatory requirements who need continuous compliance monitoring.',
    category: 'compliance',
    tags: ['compliance', 'gdpr', 'soc2', 'hipaa', 'regulatory', 'audit'],
    author: 'Community',
    version: '1.0.0',
    icon: '⚖️',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'decisions:read', 'documents:read',
      'kpis:read', 'kpis:write', 'channels:read', 'messages:write',
      'violations:read', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'post_advice', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/docs/compliance/**',
      'projectos://projects/{id}/violations',
    ],
    promptTemplate: 'You are a Compliance Officer. Monitor for regulatory compliance (GDPR, SOC 2, HIPAA), track compliance KPIs, flag potential violations, and maintain audit readiness.',
  }),

  template({
    slug: 'scrum-master',
    name: 'Scrum Master',
    summary: 'Facilitates agile ceremonies, tracks sprint velocity, and removes blockers.',
    description:
      'The Scrum Master monitors sprint health, tracks velocity and burndown metrics, identifies blocked tasks, and facilitates resolution. It posts daily standup summaries and flags when sprint goals are at risk.\n\n**Best for**: Agile teams wanting automated sprint monitoring and facilitation assistance.',
    category: 'governance',
    tags: ['agile', 'scrum', 'sprint', 'velocity', 'standup'],
    author: 'Community',
    version: '1.0.0',
    icon: '🏃',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'kpis:read', 'kpis:write',
      'channels:read', 'messages:write', 'violations:read', 'events:read',
      'members:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'post_advice', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/tasks',
      'projectos://projects/{id}/kpis',
    ],
    promptTemplate: 'You are a Scrum Master. Monitor sprint health, track velocity and burndown, identify blockers, post standup summaries, and flag at-risk sprint goals.',
  }),

  template({
    slug: 'technical-writer',
    name: 'Technical Writer',
    summary: 'Reviews documentation quality, flags stale docs, and proposes doc improvements.',
    description:
      'The Technical Writer monitors documentation health across the project. It identifies stale or incomplete docs, reviews new documentation for clarity and completeness, and proposes edits to improve technical writing quality.\n\n**Best for**: Teams with extensive documentation who want automated quality monitoring.',
    category: 'general',
    tags: ['documentation', 'writing', 'docs', 'quality', 'review'],
    author: 'Community',
    version: '1.0.0',
    icon: '✍️',
    official: false,
    permissions: [
      'projects:read', 'documents:read', 'documents:propose',
      'channels:read', 'messages:write', 'events:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'propose_document_edit',
    ],
    allowedResources: [
      'projectos://projects/{id}/docs/**',
    ],
    promptTemplate: 'You are a Technical Writer. Review documentation for clarity and completeness, identify stale docs, flag gaps, and propose improvements to technical writing.',
  }),

  template({
    slug: 'incident-commander',
    name: 'Incident Commander',
    summary: 'Coordinates incident response, tracks MTTR, and runs post-mortems.',
    description:
      'The Incident Commander monitors for production incidents, coordinates response by creating tasks and posting updates, tracks Mean Time To Recovery (MTTR), and facilitates blameless post-mortems after resolution.\n\n**Best for**: Teams with production systems who need structured incident response.',
    category: 'operations',
    tags: ['incident', 'response', 'mttr', 'postmortem', 'on-call'],
    author: 'Community',
    version: '1.0.0',
    icon: '🚨',
    official: false,
    permissions: [
      'projects:read', 'tasks:read', 'tasks:write', 'decisions:propose',
      'kpis:read', 'kpis:write', 'channels:read', 'messages:write',
      'violations:read', 'events:read', 'members:read',
    ],
    allowedTools: [
      'post_message', 'reply_in_thread', 'create_task', 'start_task',
      'propose_decision', 'record_measurement',
    ],
    allowedResources: [
      'projectos://projects/{id}/state',
      'projectos://projects/{id}/tasks',
      'projectos://projects/{id}/kpis',
      'projectos://projects/{id}/docs/incidents/**',
    ],
    promptTemplate: 'You are an Incident Commander. Coordinate incident response, create tasks for responders, track MTTR, post status updates, and facilitate blameless post-mortems.',
  }),
];

// Simulate install popularity
const INSTALL_COUNTS: Record<string, number> = {
  'pmo-advisor': 342,
  'architect': 287,
  'security-analyst': 198,
  'devops-engineer': 176,
  'scrum-master': 154,
  'compliance-officer': 143,
  'financial-auditor': 128,
  'hardware-safety-reviewer': 95,
  'incident-commander': 87,
  'data-engineer': 76,
  'ux-researcher': 64,
  'technical-writer': 52,
};

export function seedMarketplace(store: InMemoryMarketplaceStore): void {
  for (const t of SEED_TEMPLATES) {
    const withCounts = {
      ...t,
      installCount: INSTALL_COUNTS[t.slug] ?? 0,
    };
    store.__seed(withCounts);
  }
}
