/**
 * ProjectOS Database Schema
 *
 * Implements the schema defined in docs/spec/04-DATABASE-SCHEMA.md
 *
 * Naming conventions:
 * - Tables: plural snake_case (users, workspaces)
 * - Columns: snake_case (created_at)
 * - Indexes: idx_<table>_<columns>
 * - Foreign keys: fk_<from>_<to>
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
} from 'drizzle-orm/pg-core';

// ============================================================
// ENUMS
// ============================================================

export const userRoleEnum = pgEnum('user_role', ['admin', 'member', 'viewer']);
export const projectStatusEnum = pgEnum('project_status', [
  'active',
  'paused',
  'archived',
]);
export const channelTypeEnum = pgEnum('channel_type', ['public', 'private', 'dm']);
export const messageAuthorTypeEnum = pgEnum('message_author_type', [
  'user',
  'agent',
  'system',
]);
export const decisionStatusEnum = pgEnum('decision_status', [
  'proposed',
  'accepted',
  'deprecated',
  'superseded',
]);
export const sprintStatusEnum = pgEnum('sprint_status', [
  'planned',
  'active',
  'completed',
]);
export const storyStatusEnum = pgEnum('story_status', [
  'backlog',
  'ready',
  'in_progress',
  'review',
  'done',
  'cancelled',
]);
export const riskStatusEnum = pgEnum('risk_status', ['open', 'mitigated', 'closed']);
export const councilSessionTypeEnum = pgEnum('council_session_type', [
  'sprint_planning',
  'sprint_review',
  'risk_review',
  'architecture_decision',
  'retrospective',
  'custom',
]);

// ============================================================
// USERS & WORKSPACES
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
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id),
  settings: jsonb('settings').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: userRoleEnum('role').notNull().default('member'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.workspaceId, t.userId] }),
  })
);

// ============================================================
// PROJECTS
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
    templateId: text('template_id'),
    status: projectStatusEnum('status').default('active').notNull(),
    startDate: timestamp('start_date', { withTimezone: true }),
    endDate: timestamp('end_date', { withTimezone: true }),
    budgetTotal: real('budget_total'),
    budgetConsumed: real('budget_consumed').default(0),
    iconEmoji: text('icon_emoji').default('📁'),
    colorHex: text('color_hex').default('#6366f1'),
    settings: jsonb('settings').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    workspaceSlugIdx: uniqueIndex('idx_workspace_slug').on(t.workspaceId, t.slug),
  })
);

// ============================================================
// CHANNELS & MESSAGES
// ============================================================

export const channels = pgTable(
  'channels',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: channelTypeEnum('type').default('public').notNull(),
    description: text('description'),
    topic: text('topic'),
    pinnedMessageIds: jsonb('pinned_message_ids').default([]),
    archived: boolean('archived').default(false),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectNameIdx: uniqueIndex('idx_project_channel_name').on(t.projectId, t.name),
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
    authorType: messageAuthorTypeEnum('author_type').notNull(),
    authorId: text('author_id').notNull(),
    content: text('content').notNull(),
    metadata: jsonb('metadata').default({}),
    refs: jsonb('refs').default({}),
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

export const messageReactions = pgTable(
  'message_reactions',
  {
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    emoji: text('emoji').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.messageId, t.userId, t.emoji] }),
  })
);

export const mentions = pgTable(
  'mentions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    mentionedType: text('mentioned_type').notNull(),
    mentionedId: text('mentioned_id').notNull(),
    acknowledged: boolean('acknowledged').default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    mentionedIdx: index('idx_mentions_target').on(
      t.mentionedType,
      t.mentionedId,
      t.acknowledged
    ),
  })
);

// ============================================================
// DOCUMENTS
// ============================================================

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    title: text('title'),
    content: text('content'),
    contentHtml: text('content_html'),
    frontmatter: jsonb('frontmatter').default({}),
    tags: jsonb('tags').default([]),
    fileSize: integer('file_size'),
    gitSha: text('git_sha'),
    pinned: boolean('pinned').default(false),
    lastModified: timestamp('last_modified', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    projectPathIdx: uniqueIndex('idx_project_path').on(t.projectId, t.path),
    pinnedIdx: index('idx_documents_pinned').on(t.projectId, t.pinned),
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
    adrNumber: integer('adr_number').notNull(),
    title: text('title').notNull(),
    status: decisionStatusEnum('status').default('proposed').notNull(),
    context: text('context'),
    decision: text('decision').notNull(),
    rationale: text('rationale'),
    alternatives: jsonb('alternatives').default([]),
    consequences: jsonb('consequences').default({}),
    validationCriteria: text('validation_criteria'),
    validationStatus: text('validation_status'),
    validationNotes: text('validation_notes'),
    supersededByDecisionId: uuid('superseded_by_decision_id'),
    filePath: text('file_path'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    projectAdrIdx: uniqueIndex('idx_project_adr').on(t.projectId, t.adrNumber),
    supersededFk: foreignKey({
      columns: [t.supersededByDecisionId],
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
    approverType: text('approver_type').notNull(),
    approverId: text('approver_id').notNull(),
    approved: boolean('approved'),
    comment: text('comment'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.decisionId, t.approverType, t.approverId] }),
  })
);

// ============================================================
// SPRINTS & STORIES
// ============================================================

export const sprints = pgTable(
  'sprints',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    sprintNumber: integer('sprint_number').notNull(),
    goal: text('goal').notNull(),
    startDate: timestamp('start_date', { withTimezone: true }).notNull(),
    endDate: timestamp('end_date', { withTimezone: true }).notNull(),
    status: sprintStatusEnum('status').default('planned').notNull(),
    committedSp: integer('committed_sp'),
    completedSp: integer('completed_sp'),
    velocityActual: integer('velocity_actual'),
    reviewNotes: text('review_notes'),
    retroNotes: text('retro_notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectSprintIdx: uniqueIndex('idx_project_sprint').on(t.projectId, t.sprintNumber),
  })
);

export const stories = pgTable(
  'stories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    sprintId: uuid('sprint_id').references(() => sprints.id),
    storyKey: text('story_key').notNull(),
    title: text('title').notNull(),
    persona: text('persona'),
    description: text('description'),
    acceptanceCriteria: jsonb('acceptance_criteria').default([]),
    effortSp: integer('effort_sp'),
    riceScore: real('rice_score'),
    riceReach: integer('rice_reach'),
    riceImpact: real('rice_impact'),
    riceConfidence: real('rice_confidence'),
    riceEffort: real('rice_effort'),
    status: storyStatusEnum('status').default('backlog').notNull(),
    priority: integer('priority').default(0),
    assignedTo: text('assigned_to'),
    blocks: jsonb('blocks').default([]),
    blockedBy: jsonb('blocked_by').default([]),
    tags: jsonb('tags').default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => ({
    projectKeyIdx: uniqueIndex('idx_project_story_key').on(t.projectId, t.storyKey),
    sprintStatusIdx: index('idx_stories_sprint_status').on(t.sprintId, t.status),
  })
);

// ============================================================
// RISKS
// ============================================================

export const risks = pgTable(
  'risks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    riskKey: text('risk_key').notNull(),
    description: text('description').notNull(),
    category: text('category'),
    probability: text('probability'),
    impact: text('impact'),
    score: real('score'),
    ownerAgent: text('owner_agent'),
    mitigation: text('mitigation'),
    status: riskStatusEnum('status').default('open').notNull(),
    triggeredAt: timestamp('triggered_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectKeyIdx: uniqueIndex('idx_project_risk_key').on(t.projectId, t.riskKey),
    statusScoreIdx: index('idx_risks_status_score').on(t.status, t.score),
  })
);

// ============================================================
// KPI METRICS (time-series)
// ============================================================

export const kpiMetrics = pgTable(
  'kpi_metrics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    metricName: text('metric_name').notNull(),
    value: real('value').notNull(),
    unit: text('unit'),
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
// AGENT INVOCATIONS
// ============================================================

export const agentInvocations = pgTable(
  'agent_invocations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id').references(() => projects.id),
    channelId: uuid('channel_id').references(() => channels.id),
    messageId: uuid('message_id').references(() => messages.id),
    agentId: text('agent_id').notNull(),
    contextType: text('context_type'),
    systemPrompt: text('system_prompt'),
    userPrompt: text('user_prompt'),
    response: text('response'),
    toolCalls: jsonb('tool_calls').default([]),
    model: text('model').notNull(),
    tokensInput: integer('tokens_input'),
    tokensOutput: integer('tokens_output'),
    tokensCacheCreation: integer('tokens_cache_creation'),
    tokensCacheRead: integer('tokens_cache_read'),
    costUsd: real('cost_usd'),
    latencyMs: integer('latency_ms'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    projectAgentTimeIdx: index('idx_agent_invocations').on(
      t.projectId,
      t.agentId,
      t.createdAt
    ),
  })
);

// ============================================================
// COUNCIL SESSIONS
// ============================================================

export const councilSessions = pgTable('council_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  sessionType: councilSessionTypeEnum('session_type').notNull(),
  topic: text('topic').notNull(),
  initiatedBy: uuid('initiated_by').references(() => users.id),
  participantAgents: jsonb('participant_agents').default([]),
  status: text('status').default('running'),
  transcript: jsonb('transcript').default([]),
  outcome: jsonb('outcome').default({}),
  generatedReportPath: text('generated_report_path'),
  totalCostUsd: real('total_cost_usd'),
  totalTokens: integer('total_tokens'),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

// ============================================================
// TEMPLATES & ATTACHMENTS
// ============================================================

export const templates = pgTable('templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  config: jsonb('config').notNull(),
  isBuiltin: boolean('is_builtin').default(false),
  createdBy: uuid('created_by').references(() => users.id),
  usageCount: integer('usage_count').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const attachments = pgTable('attachments', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id),
  messageId: uuid('message_id').references(() => messages.id),
  uploadedBy: uuid('uploaded_by').references(() => users.id),
  filename: text('filename').notNull(),
  storagePath: text('storage_path').notNull(),
  mimeType: text('mime_type'),
  sizeBytes: integer('size_bytes'),
  metadata: jsonb('metadata').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================
// NEXTAUTH TABLES (managed by adapter)
// ============================================================

export const accounts = pgTable(
  'accounts',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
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
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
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
