# 05 — Database Schema (v2, MCP-Native)

## Design philosophy

1. **DB là index, không phải source of truth.** Files (markdown + manifest.yaml) là canon.
2. **Append-only nơi có thể.** Events, messages, audit log không bao giờ update — chỉ insert.
3. **Participants = humans + agents unified.** Discriminator column.
4. **RLS-first.** Mọi tenant table có RLS policy + helper enforce user context.
5. **High-volume types tách bảng.** Không nhồi vào `events.payload jsonb`.

---

## Tables (V1: 11 tables + NextAuth's 3)

```
Core identity:
├── users                  (NextAuth: human accounts)
├── participants           (humans + agents in projects)
└── workspaces             (top-level grouping, RLS boundary)

Project structure:
├── projects               (one per repo / one per project)
├── project_members        (participant ↔ project + role(s))
├── project_phases         (PMP phases, cached from manifest.yaml)
└── role_definitions       (built-in + custom roles per project)

Work items:
├── tasks                  (PMBoK + Kanban)
├── decisions              (ADRs)
└── decision_approvals     (vote/approve records)

Communication:
├── channels               (per project)
├── messages               (in channels, threaded)
└── mentions               (notification index)

Telemetry & governance:
├── events                 (generic activity log, append-only)
├── kpi_measurements       (time-series, partitioned)
├── violations             (active rule violations)
├── rule_acknowledgments   (snoozes)
├── file_versions          (chokidar deltas)
└── audit_log              (every tool call)

NextAuth managed:
├── accounts
├── sessions
└── verification_tokens
```

Total: **17 application tables + 3 NextAuth = 20**.

(v1 spec had 22, but specialized — v2 has 17 better-organized. Trade slightly more tables for much better query performance.)

---

## Full Drizzle Schema

```typescript
// src/lib/db/schema.ts

import {
  pgTable, uuid, text, integer, real, boolean, timestamp,
  jsonb, pgEnum, index, uniqueIndex, foreignKey, primaryKey,
  smallint, bigint
} from 'drizzle-orm/pg-core';

// ============================================================
// ENUMS
// ============================================================

export const participantTypeEnum = pgEnum('participant_type', ['human', 'agent']);
export const projectStatusEnum = pgEnum('project_status', ['active', 'paused', 'archived']);
export const channelTypeEnum = pgEnum('channel_type', ['discussion', 'role', 'private', 'dm']);
export const phaseStatusEnum = pgEnum('phase_status', ['planned', 'active', 'transitioning', 'completed']);
export const taskStatusEnum = pgEnum('task_status', ['todo', 'in_progress', 'blocked', 'done', 'cancelled']);
export const decisionStatusEnum = pgEnum('decision_status', ['proposed', 'voting', 'accepted', 'rejected', 'deprecated', 'superseded']);
export const violationStatusEnum = pgEnum('violation_status', ['active', 'snoozed', 'resolved']);
export const violationSeverityEnum = pgEnum('violation_severity', ['info', 'warning', 'critical']);

// ============================================================
// IDENTITY
// ============================================================

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name'),
  passwordHash: text('password_hash'),
  avatarUrl: text('avatar_url'),
  emailVerified: timestamp('email_verified', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const workspaces = pgTable('workspaces', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  ownerId: uuid('owner_id').notNull().references(() => users.id),
  settings: jsonb('settings').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const workspaceMembers = pgTable('workspace_members', {
  workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: text('role').notNull().default('member'),  // admin | member | viewer
  joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.workspaceId, t.userId] }),
}));

// ============================================================
// PARTICIPANTS (humans + agents)
// ============================================================

export const participants = pgTable('participants', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id),
  type: participantTypeEnum('type').notNull(),
  // for humans: link to users table
  userId: uuid('user_id').references(() => users.id),
  // for agents: identity fields
  agentName: text('agent_name'),         // e.g., "Claude Desktop (PMO)"
  agentVendor: text('agent_vendor'),      // e.g., "anthropic"
  agentDescription: text('agent_description'),
  apiKeyHash: text('api_key_hash'),       // bcrypt of API key (for agents)
  apiKeyPrefix: text('api_key_prefix'),   // first 8 chars, for display
  // common
  displayName: text('display_name').notNull(),
  avatarEmoji: text('avatar_emoji'),
  metadata: jsonb('metadata').default({}),
  active: boolean('active').default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
}, (t) => ({
  apiKeyPrefixIdx: index('idx_participants_api_key').on(t.apiKeyPrefix),
  workspaceTypeIdx: index('idx_participants_ws_type').on(t.workspaceId, t.type),
}));

// ============================================================
// PROJECTS & MEMBERSHIP
// ============================================================

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  description: text('description'),
  folderPath: text('folder_path').notNull(),
  manifestSha: text('manifest_sha'),
  status: projectStatusEnum('status').default('active').notNull(),
  iconEmoji: text('icon_emoji').default('📁'),
  colorHex: text('color_hex').default('#6366f1'),
  startDate: timestamp('start_date', { withTimezone: true }),
  endDate: timestamp('end_date', { withTimezone: true }),
  settings: jsonb('settings').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => ({
  workspaceSlugIdx: uniqueIndex('idx_workspace_project_slug').on(t.workspaceId, t.slug),
  statusIdx: index('idx_projects_status').on(t.status),
}));

export const projectMembers = pgTable('project_members', {
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  participantId: uuid('participant_id').notNull().references(() => participants.id, { onDelete: 'cascade' }),
  roles: jsonb('roles').notNull(),  // array of role names: ['admin'], ['pmo_advisor', 'qa_reviewer']
  permissions_override: jsonb('permissions_override').default({}),  // role + manual overrides
  joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  removedAt: timestamp('removed_at', { withTimezone: true }),
}, (t) => ({
  pk: primaryKey({ columns: [t.projectId, t.participantId] }),
}));

// ============================================================
// ROLES (built-in + custom)
// ============================================================

export const roleDefinitions = pgTable('role_definitions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id),  // null = built-in global
  slug: text('slug').notNull(),  // 'pmo_advisor', 'hardware_safety_reviewer'
  name: text('name').notNull(),
  description: text('description'),
  isBuiltin: boolean('is_builtin').default(false),
  extendsRole: text('extends_role'),  // reference parent role
  permissions: jsonb('permissions').notNull(),  // string array
  allowedTools: jsonb('allowed_tools').notNull(),  // string array
  allowedResources: jsonb('allowed_resources').notNull(),  // URI patterns
  promptTemplate: text('prompt_template'),  // for MCP prompts/get
  constraints: jsonb('constraints').default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectSlugIdx: uniqueIndex('idx_role_project_slug').on(t.projectId, t.slug),
}));

// ============================================================
// PROJECT PHASES (cached from manifest.yaml)
// ============================================================

export const projectPhases = pgTable('project_phases', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  order: smallint('order').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  status: phaseStatusEnum('status').default('planned').notNull(),
  deliverableCriteria: jsonb('deliverable_criteria').default({}),
  leadMeasures: jsonb('lead_measures').default([]),
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectOrderIdx: uniqueIndex('idx_phases_project_order').on(t.projectId, t.order),
  projectStatusIdx: index('idx_phases_project_status').on(t.projectId, t.status),
}));

// ============================================================
// TASKS
// ============================================================

export const tasks = pgTable('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  phaseId: uuid('phase_id').references(() => projectPhases.id),
  assigneeId: uuid('assignee_id').references(() => participants.id),
  createdById: uuid('created_by_id').references(() => participants.id),
  taskKey: text('task_key').notNull(),  // 'VPC-001'
  title: text('title').notNull(),
  description: text('description'),
  status: taskStatusEnum('status').default('todo').notNull(),
  isDeliverable: boolean('is_deliverable').default(false),
  tags: jsonb('tags').default([]),
  effortHours: real('effort_hours'),
  priority: integer('priority').default(0),
  blockedBy: jsonb('blocked_by').default([]),  // array of task IDs
  refs: jsonb('refs').default({}),  // links to decisions, docs
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (t) => ({
  projectKeyIdx: uniqueIndex('idx_tasks_project_key').on(t.projectId, t.taskKey),
  // Critical index for WIP rule:
  wipIdx: index('idx_tasks_wip').on(t.assigneeId, t.status).where(sql`status = 'in_progress'`),
  // For phase gate:
  phaseDeliverableIdx: index('idx_tasks_phase_deliverable').on(t.phaseId, t.isDeliverable, t.status),
}));

// ============================================================
// DECISIONS (ADRs)
// ============================================================

export const decisions = pgTable('decisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  phaseId: uuid('phase_id').references(() => projectPhases.id),
  adrNumber: integer('adr_number').notNull(),
  title: text('title').notNull(),
  status: decisionStatusEnum('status').default('proposed').notNull(),
  proposedById: uuid('proposed_by_id').references(() => participants.id),
  context: text('context'),
  decision: text('decision').notNull(),
  rationale: text('rationale'),
  alternatives: jsonb('alternatives').default([]),
  consequences: jsonb('consequences').default({}),
  filePath: text('file_path'),
  supersededById: uuid('superseded_by_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (t) => ({
  projectAdrIdx: uniqueIndex('idx_decisions_project_adr').on(t.projectId, t.adrNumber),
  statusIdx: index('idx_decisions_status').on(t.projectId, t.status),
  supersededFk: foreignKey({ columns: [t.supersededById], foreignColumns: [t.id] }),
}));

export const decisionApprovals = pgTable('decision_approvals', {
  decisionId: uuid('decision_id').notNull().references(() => decisions.id, { onDelete: 'cascade' }),
  participantId: uuid('participant_id').notNull().references(() => participants.id),
  vote: text('vote').notNull(),  // 'approve' | 'reject' | 'abstain'
  comment: text('comment'),
  votedAt: timestamp('voted_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.decisionId, t.participantId] }),
}));

// ============================================================
// COMMUNICATION (Conversation Hub)
// ============================================================

export const channels = pgTable('channels', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  type: channelTypeEnum('type').default('discussion').notNull(),
  description: text('description'),
  topic: text('topic'),
  associatedRole: text('associated_role'),  // e.g., 'pmo_advisor' for #pmo channel
  pinnedMessageIds: jsonb('pinned_message_ids').default([]),
  archived: boolean('archived').default(false),
  createdById: uuid('created_by_id').references(() => participants.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectNameIdx: uniqueIndex('idx_channels_project_name').on(t.projectId, t.name),
}));

export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  channelId: uuid('channel_id').notNull().references(() => channels.id, { onDelete: 'cascade' }),
  parentId: uuid('parent_id'),  // for threads
  authorId: uuid('author_id').notNull().references(() => participants.id),
  content: text('content').notNull(),
  refs: jsonb('refs').default({}),
  metadata: jsonb('metadata').default({}),
  threadCount: integer('thread_count').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  editedAt: timestamp('edited_at', { withTimezone: true }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => ({
  channelTimeIdx: index('idx_messages_channel_time').on(t.channelId, t.createdAt),
  parentIdx: index('idx_messages_parent').on(t.parentId),
  parentFk: foreignKey({ columns: [t.parentId], foreignColumns: [t.id] }),
}));

export const mentions = pgTable('mentions', {
  id: uuid('id').primaryKey().defaultRandom(),
  messageId: uuid('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  mentionedParticipantId: uuid('mentioned_participant_id').references(() => participants.id),
  mentionedRole: text('mentioned_role'),  // e.g., '@pmo' = all pmo_advisor role holders
  acknowledged: boolean('acknowledged').default(false),
  acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  participantIdx: index('idx_mentions_participant').on(t.mentionedParticipantId, t.acknowledged),
  roleIdx: index('idx_mentions_role').on(t.mentionedRole, t.acknowledged),
}));

// ============================================================
// GOVERNANCE
// ============================================================

export const violations = pgTable('violations', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  ruleId: text('rule_id').notNull(),  // 'phase_gate', 'wip_limit', ...
  violationKey: text('violation_key').notNull(),  // unique per (rule, target)
  severity: violationSeverityEnum('severity').notNull(),
  status: violationStatusEnum('status').default('active').notNull(),
  message: text('message').notNull(),
  context: jsonb('context').notNull(),
  suggestedActions: jsonb('suggested_actions').default([]),
  firstDetectedAt: timestamp('first_detected_at', { withTimezone: true }).defaultNow().notNull(),
  lastDetectedAt: timestamp('last_detected_at', { withTimezone: true }).defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
}, (t) => ({
  projectRuleKeyIdx: uniqueIndex('idx_violations_project_rule_key').on(t.projectId, t.ruleId, t.violationKey),
  statusIdx: index('idx_violations_status').on(t.projectId, t.status, t.severity),
}));

export const ruleAcknowledgments = pgTable('rule_acknowledgments', {
  id: uuid('id').primaryKey().defaultRandom(),
  violationId: uuid('violation_id').notNull().references(() => violations.id, { onDelete: 'cascade' }),
  ackById: uuid('ack_by_id').notNull().references(() => participants.id),
  reason: text('reason').notNull(),
  snoozeUntil: timestamp('snooze_until', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  violationIdx: index('idx_rule_acks_violation').on(t.violationId),
}));

// ============================================================
// EVENTS (generic activity log, append-only)
// ============================================================

export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  actorId: uuid('actor_id').references(() => participants.id),
  actorType: text('actor_type'),  // 'human' | 'agent' | 'system'
  type: text('type').notNull(),  // 'task_started', 'decision_proposed', 'phase_changed', 'file_modified', etc.
  payload: jsonb('payload').default({}),
  refs: jsonb('refs').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectTypeTimeIdx: index('idx_events_project_type_time').on(t.projectId, t.type, t.createdAt),
  actorIdx: index('idx_events_actor').on(t.actorId, t.createdAt),
}));

// ============================================================
// KPI MEASUREMENTS (time-series, partitioned by month in prod)
// ============================================================

export const kpiMeasurements = pgTable('kpi_measurements', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  metricName: text('metric_name').notNull(),
  value: real('value').notNull(),
  unit: text('unit'),
  recordedById: uuid('recorded_by_id').references(() => participants.id),
  metadata: jsonb('metadata').default({}),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectMetricTimeIdx: index('idx_kpi_project_metric_time').on(t.projectId, t.metricName, t.timestamp),
}));

// Note: partition by month in production with pg_partman or pg_cron

// ============================================================
// FILE VERSIONS (chokidar deltas)
// ============================================================

export const fileVersions = pgTable('file_versions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  path: text('path').notNull(),
  gitSha: text('git_sha'),
  contentSha256: text('content_sha256').notNull(),
  fileSize: integer('file_size'),
  modifiedBy: text('modified_by'),  // 'web-ui' | 'external' | participant_id
  changeType: text('change_type'),  // 'added' | 'modified' | 'deleted'
  detectedAt: timestamp('detected_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectPathTimeIdx: index('idx_file_versions_project_path_time').on(t.projectId, t.path, t.detectedAt),
}));

// ============================================================
// AUDIT LOG (every MCP tool call)
// ============================================================

export const auditLog = pgTable('audit_log', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id),
  participantId: uuid('participant_id').references(() => participants.id),
  participantType: text('participant_type'),
  role: text('role'),
  toolName: text('tool_name').notNull(),
  inputSummary: jsonb('input_summary'),  // truncated, sensitive fields redacted
  outputSuccess: boolean('output_success').notNull(),
  outputError: text('output_error'),
  latencyMs: integer('latency_ms'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectParticipantTimeIdx: index('idx_audit_project_participant_time').on(t.projectId, t.participantId, t.createdAt),
  toolIdx: index('idx_audit_tool').on(t.toolName, t.createdAt),
}));

// ============================================================
// NEXTAUTH TABLES
// ============================================================

export const accounts = pgTable('accounts', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  provider: text('provider').notNull(),
  providerAccountId: text('provider_account_id').notNull(),
  refresh_token: text('refresh_token'),
  access_token: text('access_token'),
  expires_at: integer('expires_at'),
  token_type: text('token_type'),
  scope: text('scope'),
  id_token: text('id_token'),
  session_state: text('session_state'),
}, (t) => ({
  pk: primaryKey({ columns: [t.provider, t.providerAccountId] }),
}));

export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable('verification_tokens', {
  identifier: text('identifier').notNull(),
  token: text('token').notNull(),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.identifier, t.token] }),
}));
```

---

## RLS Policies

All tenant tables get RLS. Helper helper enforces context:

```sql
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_measurements ENABLE ROW LEVEL SECURITY;
-- (etc, all tenant tables)

-- For humans (via user_id from NextAuth session):
CREATE POLICY project_access_via_user ON projects
USING (
  workspace_id IN (
    SELECT workspace_id FROM workspace_members
    WHERE user_id = current_setting('app.current_user_id', true)::uuid
  )
);

-- Transitively: rows in tasks, etc., visible if project visible
CREATE POLICY task_via_project ON tasks
USING (project_id IN (SELECT id FROM projects));

-- For agents (via api_key → participant.id):
-- Set app.current_participant_id instead of user_id when agent connects
CREATE POLICY project_access_via_participant ON projects
USING (
  id IN (
    SELECT project_id FROM project_members
    WHERE participant_id = current_setting('app.current_participant_id', true)::uuid
  )
);
```

Helper enforces:

```typescript
// src/lib/db/scoped.ts
export async function dbForUser<T>(
  userId: string,
  fn: (tx: typeof db) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL app.current_user_id = ${userId}`);
    return fn(tx);
  });
}

export async function dbForAgent<T>(
  participantId: string,
  fn: (tx: typeof db) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL app.current_participant_id = ${participantId}`);
    return fn(tx);
  });
}
```

---

## Critical Triggers

```sql
-- Auto-update task started_at / completed_at
CREATE OR REPLACE FUNCTION sync_task_timestamps()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'in_progress' AND OLD.status != 'in_progress' THEN
    NEW.started_at := COALESCE(NEW.started_at, NOW());
  END IF;
  IF NEW.status = 'done' AND OLD.status != 'done' THEN
    NEW.completed_at := COALESCE(NEW.completed_at, NOW());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_task_timestamps
BEFORE UPDATE OF status ON tasks
FOR EACH ROW EXECUTE FUNCTION sync_task_timestamps();

-- Auto-update message thread count
CREATE OR REPLACE FUNCTION sync_thread_count()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    UPDATE messages SET thread_count = thread_count + 1
    WHERE id = NEW.parent_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_thread_count
AFTER INSERT ON messages
FOR EACH ROW EXECUTE FUNCTION sync_thread_count();
```

---

## Migration Strategy from v1 Schema

Phase 0 đã có 22 bảng theo v1 spec. Migration plan:

```
Day 1 cắt v1 schema:
- Drop tables: agent_invocations (old), council_sessions, attachments,
  message_reactions, templates, sprints, stories, risks
- Drop columns: workspaces.settings unused fields
- Rename: kpi_metrics → kpi_measurements
- Add new tables: participants, project_phases, role_definitions,
  violations, rule_acknowledgments, mentions, file_versions
- Add columns: projects.manifest_sha, etc.

Use Drizzle migrations (not raw SQL) — generate diff.
```

---

## Sizes Estimates

For 1 solo founder + 1-3 projects + 6 agents, 1 year:

| Table | Row count | Size |
|---|---|---|
| messages | ~10K | 5MB |
| events | ~50K | 20MB |
| tasks | ~500 | 1MB |
| decisions | ~100 | 0.5MB |
| kpi_measurements | ~30K | 5MB |
| file_versions | ~5K | 2MB |
| audit_log | ~100K | 30MB |
| violations | ~1K | 1MB |
| Others | ~3K | 1MB |
| **Total** | | **~65MB** |

Fits 99% of users in default Postgres on $5 VPS.

---

## Indexes summary (only critical ones)

Already in schema definitions above. Key insights:

- `tasks (assignee_id, status) WHERE status='in_progress'` — WIP rule (partial index)
- `tasks (phase_id, is_deliverable, status)` — phase gate check
- `decisions (project_id, status)` — pending decisions list
- `events (project_id, type, created_at)` — timeline queries
- `kpi_measurements (project_id, metric_name, timestamp)` — KPI time-series
- `messages (channel_id, created_at)` — chat pagination
- `audit_log (project_id, participant_id, created_at)` — audit queries

Don't add more until performance demands it.

---

## What's deferred to v2 (post-V1)

- Vector embeddings for semantic search (pgvector)
- Partitioning for kpi_measurements (pg_partman)
- Foreign data wrappers for cross-project queries
- Time-series compression
- Read replicas

V1: single Postgres instance, default config. Good enough for 100+ users.
