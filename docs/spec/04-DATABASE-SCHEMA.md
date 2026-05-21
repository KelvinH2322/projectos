# 04 — Database Schema (PostgreSQL 16)

## Design Principles

1. **UUIDs everywhere** — easier for distributed sync, no leaked counts
2. **Timestamps with timezone** — `TIMESTAMPTZ`, always UTC stored
3. **Soft deletes** — `deleted_at` column instead of DELETE
4. **JSONB for flexibility** — metadata, frontmatter, configs
5. **Triggers for FTS** — auto-update search columns on INSERT/UPDATE
6. **Row-level security** — for multi-tenancy in hosted SaaS
7. **Partitioning** — `kpi_metrics` partitioned by month

---

## Drizzle Schema (TypeScript)

File: `src/lib/db/schema.ts`

```typescript
import {
  pgTable, uuid, text, integer, real, boolean, timestamp,
  jsonb, pgEnum, index, uniqueIndex, foreignKey, primaryKey,
  vector,  // pgvector for semantic search (Phase 3)
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ============================================================
// ENUMS
// ============================================================

export const userRoleEnum = pgEnum('user_role', ['admin', 'member', 'viewer']);
export const projectStatusEnum = pgEnum('project_status', ['active', 'paused', 'archived']);
export const channelTypeEnum = pgEnum('channel_type', ['public', 'private', 'dm']);
export const messageAuthorTypeEnum = pgEnum('message_author_type', ['user', 'agent', 'system']);
export const decisionStatusEnum = pgEnum('decision_status', [
  'proposed', 'accepted', 'deprecated', 'superseded'
]);
export const sprintStatusEnum = pgEnum('sprint_status', ['planned', 'active', 'completed']);
export const storyStatusEnum = pgEnum('story_status', [
  'backlog', 'ready', 'in_progress', 'review', 'done', 'cancelled'
]);
export const riskStatusEnum = pgEnum('risk_status', ['open', 'mitigated', 'closed']);
export const councilSessionTypeEnum = pgEnum('council_session_type', [
  'sprint_planning', 'sprint_review', 'risk_review',
  'architecture_decision', 'retrospective', 'custom'
]);

// ============================================================
// USERS & WORKSPACES
// ============================================================

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name'),
  passwordHash: text('password_hash'),  // NULL if OAuth-only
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
  role: userRoleEnum('role').notNull().default('member'),
  joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.workspaceId, t.userId] }),
}));

// ============================================================
// PROJECTS
// ============================================================

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  description: text('description'),
  folderPath: text('folder_path').notNull(),  // e.g., "C:\\Users\\khoah\\viplc"
  templateId: uuid('template_id').references(() => templates.id),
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
}, (t) => ({
  workspaceSlugIdx: uniqueIndex('idx_workspace_slug').on(t.workspaceId, t.slug),
}));

// ============================================================
// CHANNELS & MESSAGES (Slack-like)
// ============================================================

export const channels = pgTable('channels', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  type: channelTypeEnum('type').default('public').notNull(),
  description: text('description'),
  topic: text('topic'),
  pinnedMessageIds: jsonb('pinned_message_ids').default([]),
  archived: boolean('archived').default(false),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectNameIdx: uniqueIndex('idx_project_channel_name').on(t.projectId, t.name),
}));

export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  channelId: uuid('channel_id').notNull().references(() => channels.id, { onDelete: 'cascade' }),
  parentId: uuid('parent_id'),  // self-reference for threads
  authorType: messageAuthorTypeEnum('author_type').notNull(),
  authorId: text('author_id').notNull(),  // user UUID OR agent slug
  content: text('content').notNull(),
  metadata: jsonb('metadata').default({}),
  // metadata examples:
  //   user: {edited_at, mentions: [agent_ids], reactions: {emoji: count}}
  //   agent: {model, tokens_in, tokens_out, cost_usd, tool_calls: [...]}
  references: jsonb('references').default({}),
  // references examples: {adr_ids: [uuid], story_ids: [uuid], risk_ids: [uuid]}
  threadCount: integer('thread_count').default(0),
  contentTsv: text('content_tsv'),  // tsvector via trigger
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  editedAt: timestamp('edited_at', { withTimezone: true }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => ({
  channelTimeIdx: index('idx_messages_channel_time').on(t.channelId, t.createdAt.desc()),
  parentIdx: index('idx_messages_parent').on(t.parentId),
  parentFk: foreignKey({ columns: [t.parentId], foreignColumns: [t.id] }),
}));

export const messageReactions = pgTable('message_reactions', {
  messageId: uuid('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  emoji: text('emoji').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.messageId, t.userId, t.emoji] }),
}));

export const mentions = pgTable('mentions', {
  id: uuid('id').primaryKey().defaultRandom(),
  messageId: uuid('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  mentionedType: text('mentioned_type').notNull(),  // 'user' | 'agent'
  mentionedId: text('mentioned_id').notNull(),
  acknowledged: boolean('acknowledged').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  mentionedIdx: index('idx_mentions_target').on(t.mentionedType, t.mentionedId, t.acknowledged),
}));

// ============================================================
// DOCUMENTS (synced from filesystem)
// ============================================================

export const documents = pgTable('documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  path: text('path').notNull(),         // relative to project folder
  title: text('title'),                  // from frontmatter or filename
  content: text('content'),              // raw markdown
  contentHtml: text('content_html'),     // rendered (cached)
  frontmatter: jsonb('frontmatter').default({}),
  tags: jsonb('tags').default([]),
  fileSize: integer('file_size'),
  gitSha: text('git_sha'),
  pinned: boolean('pinned').default(false),
  lastModified: timestamp('last_modified', { withTimezone: true }),
  contentTsv: text('content_tsv'),       // tsvector for FTS
  embedding: vector('embedding', { dimensions: 1536 }),  // Phase 3: semantic search
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => ({
  projectPathIdx: uniqueIndex('idx_project_path').on(t.projectId, t.path),
  pinnedIdx: index('idx_documents_pinned').on(t.projectId, t.pinned),
}));

// ============================================================
// DECISIONS (ADRs)
// ============================================================

export const decisions = pgTable('decisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  adrNumber: integer('adr_number').notNull(),
  title: text('title').notNull(),
  status: decisionStatusEnum('status').default('proposed').notNull(),
  context: text('context'),
  decision: text('decision').notNull(),
  rationale: text('rationale'),
  alternatives: jsonb('alternatives').default([]),
  // alternatives: [{option, pros[], cons[], why_rejected}]
  consequences: jsonb('consequences').default({}),
  // consequences: {positive[], negative[], risks[]}
  validationCriteria: text('validation_criteria'),
  validationStatus: text('validation_status'),  // pending|passed|failed
  validationNotes: text('validation_notes'),
  supersededByDecisionId: uuid('superseded_by_decision_id'),
  filePath: text('file_path'),  // link to markdown file
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (t) => ({
  projectAdrIdx: uniqueIndex('idx_project_adr').on(t.projectId, t.adrNumber),
  supersededFk: foreignKey({ columns: [t.supersededByDecisionId], foreignColumns: [t.id] }),
}));

export const decisionApprovals = pgTable('decision_approvals', {
  decisionId: uuid('decision_id').notNull().references(() => decisions.id, { onDelete: 'cascade' }),
  approverType: text('approver_type').notNull(),  // 'user' | 'agent'
  approverId: text('approver_id').notNull(),
  approved: boolean('approved'),  // null = pending, true = approved, false = rejected
  comment: text('comment'),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
}, (t) => ({
  pk: primaryKey({ columns: [t.decisionId, t.approverType, t.approverId] }),
}));

// ============================================================
// SPRINTS & STORIES
// ============================================================

export const sprints = pgTable('sprints', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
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
}, (t) => ({
  projectSprintIdx: uniqueIndex('idx_project_sprint').on(t.projectId, t.sprintNumber),
}));

export const stories = pgTable('stories', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  sprintId: uuid('sprint_id').references(() => sprints.id),
  storyKey: text('story_key').notNull(),  // "VPC-001"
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
  priority: integer('priority').default(0),  // for ordering within backlog
  assignedTo: text('assigned_to'),  // user UUID or agent slug
  blocks: jsonb('blocks').default([]),  // array of story IDs
  blockedBy: jsonb('blocked_by').default([]),
  tags: jsonb('tags').default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (t) => ({
  projectKeyIdx: uniqueIndex('idx_project_story_key').on(t.projectId, t.storyKey),
  sprintStatusIdx: index('idx_stories_sprint_status').on(t.sprintId, t.status),
}));

// ============================================================
// RISKS
// ============================================================

export const risks = pgTable('risks', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  riskKey: text('risk_key').notNull(),  // "R001"
  description: text('description').notNull(),
  category: text('category'),  // Technical|Compliance|Market|Resource|Financial
  probability: text('probability'),  // L|M|H
  impact: text('impact'),            // L|M|H
  score: real('score'),               // computed
  ownerAgent: text('owner_agent'),
  mitigation: text('mitigation'),
  status: riskStatusEnum('status').default('open').notNull(),
  triggeredAt: timestamp('triggered_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectKeyIdx: uniqueIndex('idx_project_risk_key').on(t.projectId, t.riskKey),
  statusScoreIdx: index('idx_risks_status_score').on(t.status, t.score),
}));

// ============================================================
// KPI METRICS (time-series, partitioned)
// ============================================================

export const kpiMetrics = pgTable('kpi_metrics', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  metricName: text('metric_name').notNull(),  // "spi"|"cpi"|"latency_p99"|"coverage"
  value: real('value').notNull(),
  unit: text('unit'),  // "ratio"|"µs"|"percent"|"usd"
  metadata: jsonb('metadata').default({}),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  projectMetricTimeIdx: index('idx_kpi_project_metric_time')
    .on(t.projectId, t.metricName, t.timestamp.desc()),
}));

// Note: Partition kpi_metrics by month in production
// CREATE TABLE kpi_metrics_y2025m01 PARTITION OF kpi_metrics
//   FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

// ============================================================
// AGENT INVOCATIONS (audit trail)
// ============================================================

export const agentInvocations = pgTable('agent_invocations', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id),
  channelId: uuid('channel_id').references(() => channels.id),
  messageId: uuid('message_id').references(() => messages.id),
  agentId: text('agent_id').notNull(),  // 'cto-agent'
  contextType: text('context_type'),     // 'chat'|'standup'|'decision'|'review'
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
}, (t) => ({
  projectAgentTimeIdx: index('idx_agent_invocations')
    .on(t.projectId, t.agentId, t.createdAt.desc()),
}));

// ============================================================
// COUNCIL SESSIONS (multi-agent meetings)
// ============================================================

export const councilSessions = pgTable('council_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  sessionType: councilSessionTypeEnum('session_type').notNull(),
  topic: text('topic').notNull(),
  initiatedBy: uuid('initiated_by').references(() => users.id),
  participantAgents: jsonb('participant_agents').default([]),
  status: text('status').default('running'),  // running|completed|failed
  transcript: jsonb('transcript').default([]),
  // transcript: [{agent_id, content, timestamp, references}]
  outcome: jsonb('outcome').default({}),
  // outcome: {decision_ids[], action_items[], next_steps}
  generatedReportPath: text('generated_report_path'),
  totalCostUsd: real('total_cost_usd'),
  totalTokens: integer('total_tokens'),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

// ============================================================
// TEMPLATES
// ============================================================

export const templates = pgTable('templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  config: jsonb('config').notNull(),
  // config: {channels, agents, skills, folder_structure, kpis, doc_templates}
  isBuiltin: boolean('is_builtin').default(false),
  createdBy: uuid('created_by').references(() => users.id),
  usageCount: integer('usage_count').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================
// ATTACHMENTS
// ============================================================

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
// NEXTAUTH TABLES (auto-managed by adapter)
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
```

---

## Critical SQL: Triggers for FTS

File: `src/lib/db/migrations/triggers.sql`

```sql
-- Trigger: keep messages.content_tsv updated
CREATE OR REPLACE FUNCTION update_messages_content_tsv()
RETURNS TRIGGER AS $$
BEGIN
  NEW.content_tsv := to_tsvector('simple', COALESCE(NEW.content, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_messages_content_tsv
BEFORE INSERT OR UPDATE OF content ON messages
FOR EACH ROW EXECUTE FUNCTION update_messages_content_tsv();

CREATE INDEX idx_messages_content_fts ON messages USING GIN(content_tsv);

-- Same for documents
CREATE OR REPLACE FUNCTION update_documents_content_tsv()
RETURNS TRIGGER AS $$
BEGIN
  NEW.content_tsv := to_tsvector('simple',
    COALESCE(NEW.title, '') || ' ' || COALESCE(NEW.content, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_documents_content_tsv
BEFORE INSERT OR UPDATE OF title, content ON documents
FOR EACH ROW EXECUTE FUNCTION update_documents_content_tsv();

CREATE INDEX idx_documents_content_fts ON documents USING GIN(content_tsv);

-- Auto-update sprint stats when stories change status
CREATE OR REPLACE FUNCTION update_sprint_stats()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE sprints
  SET completed_sp = (
    SELECT COALESCE(SUM(effort_sp), 0)
    FROM stories
    WHERE sprint_id = NEW.sprint_id AND status = 'done'
  )
  WHERE id = NEW.sprint_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_sprint_stats
AFTER INSERT OR UPDATE OF status ON stories
FOR EACH ROW WHEN (NEW.sprint_id IS NOT NULL)
EXECUTE FUNCTION update_sprint_stats();

-- Auto-compute risk score
CREATE OR REPLACE FUNCTION compute_risk_score()
RETURNS TRIGGER AS $$
BEGIN
  NEW.score := CASE NEW.probability
    WHEN 'L' THEN 0.3
    WHEN 'M' THEN 0.5
    WHEN 'H' THEN 0.8
    ELSE 0 END
  * CASE NEW.impact
    WHEN 'L' THEN 1
    WHEN 'M' THEN 3
    WHEN 'H' THEN 5
    ELSE 0 END;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_compute_risk_score
BEFORE INSERT OR UPDATE OF probability, impact ON risks
FOR EACH ROW EXECUTE FUNCTION compute_risk_score();
```

---

## Partitioning Strategy (Production)

```sql
-- KPI metrics: partition by month
-- Auto-create partitions with pg_partman extension

CREATE EXTENSION IF NOT EXISTS pg_partman;

SELECT partman.create_parent(
  p_parent_table => 'public.kpi_metrics',
  p_control => 'timestamp',
  p_type => 'range',
  p_interval => 'monthly',
  p_premake => 3  -- pre-create 3 months ahead
);
```

---

## Row-Level Security (Hosted SaaS)

```sql
-- Enable RLS on all tenant tables
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
-- ... etc for all tables

-- Policy: user can only see projects in their workspaces
CREATE POLICY user_workspace_access ON projects
USING (
  workspace_id IN (
    SELECT workspace_id FROM workspace_members
    WHERE user_id = current_setting('app.current_user_id')::uuid
  )
);

-- Set user context in session before each query:
-- SET app.current_user_id = '...';
```

---

## Backup Strategy

```bash
# Daily backup script
pg_dump -Fc projectos > /backups/projectos-$(date +%Y%m%d).dump

# Restore
pg_restore -d projectos /backups/projectos-20260521.dump

# Point-in-time recovery: enable WAL archiving
# postgresql.conf:
#   wal_level = replica
#   archive_mode = on
#   archive_command = 'cp %p /wal_archive/%f'
```

## Schema Size Estimates

For solo founder use (1 project, 24 months):
- `messages`: ~50K rows × 2KB = 100 MB
- `documents`: ~500 rows × 50KB = 25 MB
- `kpi_metrics`: ~50K rows × 200B = 10 MB
- `agent_invocations`: ~10K rows × 5KB = 50 MB
- All other tables: < 5 MB combined
- **Total: ~200 MB** for full 2-year project history

For 10-person team, 5 projects, 5 years: ~10 GB (fits on any VPS)
