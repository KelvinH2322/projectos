/**
 * ProjectOS v2 Schema (Vòng 1A)
 *
 * Implements 05-DATABASE-SCHEMA.md from spec-v2.
 * 17 application tables + 3 NextAuth tables.
 *
 * Design principles:
 * - File-first (markdown source of truth); DB is index
 * - Append-only where possible (events, messages, audit_log)
 * - Participants table unifies humans + agents (discriminator)
 * - RLS via dbForUser() / dbForAgent() helpers
 * - High-volume types split out (kpi_measurements, file_versions, audit_log)
 */

import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
  foreignKey,
  primaryKey,
  smallint,
} from 'drizzle-orm/pg-core';

// ============================================================
// ENUMS
// ============================================================

export const participantTypeEnum = pgEnum('participant_type', ['human', 'agent']);
export const projectStatusEnum = pgEnum('project_status', ['active', 'paused', 'archived']);
export const channelTypeEnum = pgEnum('channel_type', ['discussion', 'role', 'private', 'dm']);
export const phaseStatusEnum = pgEnum('phase_status', [
  'planned', 'active', 'transitioning', 'completed',
]);
export const taskStatusEnum = pgEnum('task_status', [
  'todo', 'in_progress', 'blocked', 'done', 'cancelled',
]);
export const decisionStatusEnum = pgEnum('decision_status', [
  'proposed', 'voting', 'accepted', 'rejected', 'deprecated', 'superseded',
]);
export const violationStatusEnum = pgEnum('violation_status', ['active', 'snoozed', 'resolved']);
export const violationSeverityEnum = pgEnum('violation_severity', ['info', 'warning', 'critical']);

// ============================================================
// IDENTITY: users, workspaces, workspace_members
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

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('member'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.workspaceId, t.userId] }),
  })
);

// ============================================================
// PARTICIPANTS (humans + agents — unified)
// ============================================================

export const participants = pgTable(
  'participants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id),
    type: participantTypeEnum('type').notNull(),
    userId: uuid('user_id').references(() => users.id),
    agentName: text('agent_name'),
    agentVendor: text('agent_vendor'),
    agentDescription: text('agent_description'),
    apiKeyHash: text('api_key_hash'),
    apiKeyPrefix: text('api_key_prefix'),
    displayName: text('display_name').notNull(),
    avatarEmoji: text('avatar_emoji'),
    metadata: jsonb('metadata').default({}),
    active: boolean('active').default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
  },
  (t) => ({
    apiKeyPrefixIdx: index('idx_participants_api_key').on(t.apiKeyPrefix),
    workspaceTypeIdx: index('idx_participants_ws_type').on(t.workspaceId, t.type),
  })
);

// ============================================================
// PROJECTS & MEMBERSHIP
// ============================================================

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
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
  },
  (t) => ({
    workspaceSlugIdx: uniqueIndex('idx_workspace_project_slug').on(t.workspaceId, t.slug),
    statusIdx: index('idx_projects_status').on(t.status),
  })
);

export const projectMembers = pgTable(
  'project_members',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    roles: jsonb('roles').notNull(),
    rolePrimaryFor: jsonb('role_primary_for').default([]),
    permissionsOverride: jsonb('permissions_override').default({}),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
    removedAt: timestamp('removed_at', { withTimezone: true }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.projectId, t.participantId] }),
  })
);

// ============================================================
// ROLES (built-in + custom)
// ============================================================

export const roleDefinitions = pgTable(
  'role_definitions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id').references(() => projects.id),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    isBuiltin: boolean('is_builtin').default(false),
    extendsRole: text('extends_role'),
    permissions: jsonb('permissions').notNull(),
    allowedTools: jsonb('allowed_tools').notNull(),
    allowedResources: jsonb('allowed_resources').notNull(),
    promptTemplate: text('prompt_template'),
    constraints: jsonb('constraints').default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectSlugIdx: uniqueIndex('idx_role_project_slug').on(t.projectId, t.slug),
  })
);

// ============================================================
// PROJECT PHASES
// ============================================================

export const projectPhases = pgTable(
  'project_phases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    order: smallint('order').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    status: phaseStatusEnum('status').default('planned').notNull(),
    deliverableCriteria: jsonb('deliverable_criteria').default({}),
    leadMeasures: jsonb('lead_measures').default([]),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectOrderIdx: uniqueIndex('idx_phases_project_order').on(t.projectId, t.order),
    projectStatusIdx: index('idx_phases_project_status').on(t.projectId, t.status),
  })
);

// ============================================================
// TASKS (PMBoK + Kanban)
// ============================================================

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    phaseId: uuid('phase_id').references(() => projectPhases.id),
    assigneeId: uuid('assignee_id').references(() => participants.id),
    createdById: uuid('created_by_id').references(() => participants.id),
    taskKey: text('task_key').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    status: taskStatusEnum('status').default('todo').notNull(),
    isDeliverable: boolean('is_deliverable').default(false),
    tags: jsonb('tags').default([]),
    effortHours: real('effort_hours'),
    priority: integer('priority').default(0),
    blockedBy: jsonb('blocked_by').default([]),
    refs: jsonb('refs').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => ({
    projectKeyIdx: uniqueIndex('idx_tasks_project_key').on(t.projectId, t.taskKey),
    assigneeStatusIdx: index('idx_tasks_assignee_status').on(t.assigneeId, t.status),
    phaseDeliverableIdx: index('idx_tasks_phase_deliverable').on(
      t.phaseId,
      t.isDeliverable,
      t.status
    ),
  })
);

// ============================================================
// DECISIONS (ADRs)
// ============================================================

export const decisions = pgTable(
  'decisions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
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
  },
  (t) => ({
    projectAdrIdx: uniqueIndex('idx_decisions_project_adr').on(t.projectId, t.adrNumber),
    statusIdx: index('idx_decisions_status').on(t.projectId, t.status),
    supersededFk: foreignKey({
      columns: [t.supersededById],
      foreignColumns: [t.id],
    }),
  })
);

export const decisionApprovals = pgTable(
  'decision_approvals',
  {
    decisionId: uuid('decision_id')
      .notNull()
      .references(() => decisions.id, { onDelete: 'cascade' }),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id),
    vote: text('vote').notNull(),
    comment: text('comment'),
    votedAt: timestamp('voted_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.decisionId, t.participantId] }),
  })
);

// ============================================================
// COMMUNICATION (Conversation Hub)
// ============================================================

export const channels = pgTable(
  'channels',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: channelTypeEnum('type').default('discussion').notNull(),
    description: text('description'),
    topic: text('topic'),
    associatedRole: text('associated_role'),
    pinnedMessageIds: jsonb('pinned_message_ids').default([]),
    archived: boolean('archived').default(false),
    createdById: uuid('created_by_id').references(() => participants.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectNameIdx: uniqueIndex('idx_channels_project_name').on(t.projectId, t.name),
  })
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    channelId: uuid('channel_id')
      .notNull()
      .references(() => channels.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id'),
    authorId: uuid('author_id').notNull().references(() => participants.id),
    content: text('content').notNull(),
    refs: jsonb('refs').default({}),
    metadata: jsonb('metadata').default({}),
    threadCount: integer('thread_count').default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    editedAt: timestamp('edited_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    channelTimeIdx: index('idx_messages_channel_time').on(t.channelId, t.createdAt),
    parentIdx: index('idx_messages_parent').on(t.parentId),
    parentFk: foreignKey({ columns: [t.parentId], foreignColumns: [t.id] }),
  })
);

export const mentions = pgTable(
  'mentions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    mentionedParticipantId: uuid('mentioned_participant_id').references(() => participants.id),
    mentionedRole: text('mentioned_role'),
    acknowledged: boolean('acknowledged').default(false),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    participantIdx: index('idx_mentions_participant').on(t.mentionedParticipantId, t.acknowledged),
    roleIdx: index('idx_mentions_role').on(t.mentionedRole, t.acknowledged),
  })
);

// ============================================================
// GOVERNANCE
// ============================================================

export const violations = pgTable(
  'violations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    ruleId: text('rule_id').notNull(),
    violationKey: text('violation_key').notNull(),
    severity: violationSeverityEnum('severity').notNull(),
    status: violationStatusEnum('status').default('active').notNull(),
    message: text('message').notNull(),
    context: jsonb('context').notNull(),
    suggestedActions: jsonb('suggested_actions').default([]),
    firstDetectedAt: timestamp('first_detected_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastDetectedAt: timestamp('last_detected_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => ({
    projectRuleKeyIdx: uniqueIndex('idx_violations_project_rule_key').on(
      t.projectId,
      t.ruleId,
      t.violationKey
    ),
    statusIdx: index('idx_violations_status').on(t.projectId, t.status, t.severity),
  })
);

export const ruleAcknowledgments = pgTable(
  'rule_acknowledgments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    violationId: uuid('violation_id')
      .notNull()
      .references(() => violations.id, { onDelete: 'cascade' }),
    ackById: uuid('ack_by_id').notNull().references(() => participants.id),
    reason: text('reason').notNull(),
    snoozeUntil: timestamp('snooze_until', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    violationIdx: index('idx_rule_acks_violation').on(t.violationId),
  })
);

// ============================================================
// EVENTS (generic activity log, append-only)
// ============================================================

export const events = pgTable(
  'events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => participants.id),
    actorType: text('actor_type'),
    type: text('type').notNull(),
    payload: jsonb('payload').default({}),
    refs: jsonb('refs').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectTypeTimeIdx: index('idx_events_project_type_time').on(
      t.projectId,
      t.type,
      t.createdAt
    ),
    actorIdx: index('idx_events_actor').on(t.actorId, t.createdAt),
  })
);

// ============================================================
// KPI MEASUREMENTS (time-series)
// ============================================================

export const kpiMeasurements = pgTable(
  'kpi_measurements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    metricName: text('metric_name').notNull(),
    value: real('value').notNull(),
    unit: text('unit'),
    recordedById: uuid('recorded_by_id').references(() => participants.id),
    metadata: jsonb('metadata').default({}),
    timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectMetricTimeIdx: index('idx_kpi_project_metric_time').on(
      t.projectId,
      t.metricName,
      t.timestamp
    ),
  })
);

// ============================================================
// FILE VERSIONS (chokidar deltas)
// ============================================================

export const fileVersions = pgTable(
  'file_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    gitSha: text('git_sha'),
    contentSha256: text('content_sha256').notNull(),
    fileSize: integer('file_size'),
    modifiedBy: text('modified_by'),
    changeType: text('change_type'),
    detectedAt: timestamp('detected_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectPathTimeIdx: index('idx_file_versions_project_path_time').on(
      t.projectId,
      t.path,
      t.detectedAt
    ),
  })
);

// ============================================================
// AUDIT LOG (every MCP tool call)
// ============================================================

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id').references(() => projects.id),
    participantId: uuid('participant_id').references(() => participants.id),
    participantType: text('participant_type'),
    role: text('role'),
    toolName: text('tool_name').notNull(),
    inputSummary: jsonb('input_summary'),
    outputSuccess: boolean('output_success').notNull(),
    outputError: text('output_error'),
    latencyMs: integer('latency_ms'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectParticipantTimeIdx: index('idx_audit_project_participant_time').on(
      t.projectId,
      t.participantId,
      t.createdAt
    ),
    toolIdx: index('idx_audit_tool').on(t.toolName, t.createdAt),
  })
);

// ============================================================
// NEXTAUTH TABLES
// ============================================================

export const accounts = pgTable(
  'accounts',
  {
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
  },
  (t) => ({
    pk: primaryKey({ columns: [t.provider, t.providerAccountId] }),
  })
);

export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.identifier, t.token] }),
  })
);
