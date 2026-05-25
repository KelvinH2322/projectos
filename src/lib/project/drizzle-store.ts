/**
 * DrizzleProjectStore — Postgres-backed implementation of ProjectStore.
 *
 * Created: Vong 2 Tuan 7 (T7-004)
 *
 * All methods use Drizzle ORM queries against the schema defined in
 * `src/lib/db/schema.ts`. This adapter is NOT runtime-tested yet because
 * no live Postgres instance is required during Vong 2 development.
 *
 * Wire-up plan (Vong 2 Tuan 9):
 * ─────────────────────────────
 * 1. In `src/lib/project/index.ts`, check `process.env.DATABASE_URL`:
 *    - If set → export `new DrizzleProjectStore(db)` as the singleton
 *    - If unset → fall back to `InMemoryProjectStore` + demo-seed
 * 2. Run `npm run db:push` to apply schema to a local Postgres instance
 * 3. Write a seed script that populates DB with demo data matching demo-seed.ts
 * 4. Integration-test each method against the real DB
 * 5. Update middleware to pass scoped DB via `dbForUser()` for RLS
 *
 * Notes on incomplete mappings:
 * - listKpiDefs: KPI definitions live in manifest.yaml (file-first), not DB.
 *   Returns empty array. Tuan 9 will add a kpi_definitions table or read from manifest.
 * - listDocTree / getDoc: Documents are file-system-based (markdown source of truth).
 *   Returns empty/null. Tuan 9 will integrate with chokidar file index.
 * - Workspace description/iconEmoji: Not in DB columns; stored in `settings` JSONB.
 * - currentPhaseId: Derived via subquery on projectPhases (status = 'active').
 * - Task assigneeName: Resolved via JOIN with participants table.
 * - ActivityEvent message/actorName: Resolved via JOIN with participants + payload JSONB.
 */

import { eq, and, desc, gte, asc, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import type * as schemaImport from '@/lib/db/schema';
import {
  workspaces,
  projects,
  projectPhases,
  tasks,
  decisions,
  decisionApprovals,
  violations,
  kpiMeasurements,
  events,
  participants,
} from '@/lib/db/schema';

import type { ProjectStore } from './store';
import type {
  Workspace,
  ProjectSummary,
  Phase,
  Task,
  Decision,
  ActiveViolation,
  KpiPoint,
  KpiDef,
  DocNode,
  DocContent,
  ActivityEvent,
} from './types';

type DB = PostgresJsDatabase<typeof schemaImport>;

// ────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────

/** Extract description / iconEmoji from workspace settings JSONB */
function parseWorkspaceSettings(settings: unknown): {
  description?: string;
  iconEmoji?: string;
} {
  if (settings && typeof settings === 'object') {
    const s = settings as Record<string, unknown>;
    return {
      description: typeof s.description === 'string' ? s.description : undefined,
      iconEmoji: typeof s.iconEmoji === 'string' ? s.iconEmoji : undefined,
    };
  }
  return {};
}

// ────────────────────────────────────────────────────────────────────
// DrizzleProjectStore
// ────────────────────────────────────────────────────────────────────

export class DrizzleProjectStore implements ProjectStore {
  constructor(private db: DB) {}

  // ──── Workspace + Multi-project ────────────────────────────────

  async listWorkspaces(): Promise<Workspace[]> {
    const rows = await this.db
      .select()
      .from(workspaces)
      .orderBy(asc(workspaces.name));

    return rows.map((r) => {
      const extra = parseWorkspaceSettings(r.settings);
      return {
        id: r.id,
        slug: r.slug,
        name: r.name,
        description: extra.description,
        iconEmoji: extra.iconEmoji,
      };
    });
  }

  async getWorkspace(slug: string): Promise<Workspace | null> {
    const rows = await this.db
      .select()
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (rows.length === 0) return null;

    const r = rows[0];
    const extra = parseWorkspaceSettings(r.settings);
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: extra.description,
      iconEmoji: extra.iconEmoji,
    };
  }

  async listProjects(workspaceId?: string): Promise<ProjectSummary[]> {
    // Base query: non-deleted projects
    const condition = workspaceId
      ? and(eq(projects.workspaceId, workspaceId), sql`${projects.deletedAt} IS NULL`)
      : sql`${projects.deletedAt} IS NULL`;

    const rows = await this.db
      .select()
      .from(projects)
      .where(condition)
      .orderBy(asc(projects.name));

    // Batch-resolve currentPhaseId for all projects
    const projectIds = rows.map((r) => r.id);
    const activePhaseMap = await this.resolveActivePhases(projectIds);

    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      slug: r.slug,
      name: r.name,
      description: r.description ?? undefined,
      iconEmoji: r.iconEmoji ?? undefined,
      colorHex: r.colorHex ?? undefined,
      status: r.status as ProjectSummary['status'],
      startDate: r.startDate ?? undefined,
      endDate: r.endDate ?? undefined,
      currentPhaseId: activePhaseMap.get(r.id),
    }));
  }

  async getProject(slug: string): Promise<ProjectSummary | null> {
    const rows = await this.db
      .select()
      .from(projects)
      .where(and(eq(projects.slug, slug), sql`${projects.deletedAt} IS NULL`))
      .limit(1);

    if (rows.length === 0) return null;

    const r = rows[0];
    const activePhaseMap = await this.resolveActivePhases([r.id]);

    return {
      id: r.id,
      workspaceId: r.workspaceId,
      slug: r.slug,
      name: r.name,
      description: r.description ?? undefined,
      iconEmoji: r.iconEmoji ?? undefined,
      colorHex: r.colorHex ?? undefined,
      status: r.status as ProjectSummary['status'],
      startDate: r.startDate ?? undefined,
      endDate: r.endDate ?? undefined,
      currentPhaseId: activePhaseMap.get(r.id),
    };
  }

  // ──── Phases ───────────────────────────────────────────────────

  async listPhases(projectId: string): Promise<Phase[]> {
    const rows = await this.db
      .select()
      .from(projectPhases)
      .where(eq(projectPhases.projectId, projectId))
      .orderBy(asc(projectPhases.order));

    return rows.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      order: r.order,
      name: r.name,
      status: r.status as Phase['status'],
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      // targetCompletion not in DB schema yet — will add in Tuan 9
      targetCompletion: null,
    }));
  }

  // ──── Tasks ────────────────────────────────────────────────────

  async listTasks(projectId: string): Promise<Task[]> {
    // LEFT JOIN participants to resolve assigneeName
    const rows = await this.db
      .select({
        id: tasks.id,
        projectId: tasks.projectId,
        taskKey: tasks.taskKey,
        title: tasks.title,
        status: tasks.status,
        phaseId: tasks.phaseId,
        tags: tasks.tags,
        isDeliverable: tasks.isDeliverable,
        createdAt: tasks.createdAt,
        assigneeName: participants.displayName,
      })
      .from(tasks)
      .leftJoin(participants, eq(tasks.assigneeId, participants.id))
      .where(eq(tasks.projectId, projectId))
      .orderBy(desc(tasks.createdAt));

    return rows.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      taskKey: r.taskKey,
      title: r.title,
      status: r.status as Task['status'],
      assigneeName: r.assigneeName ?? undefined,
      phaseId: r.phaseId ?? undefined,
      tags: (r.tags as string[]) ?? [],
      isDeliverable: r.isDeliverable ?? false,
      createdAt: r.createdAt,
    }));
  }

  // ──── Decisions ────────────────────────────────────────────────

  async listDecisions(projectId: string): Promise<Decision[]> {
    const rows = await this.db
      .select()
      .from(decisions)
      .where(eq(decisions.projectId, projectId))
      .orderBy(desc(decisions.adrNumber));

    // Batch-load approvals + proposer names for all decisions
    const decisionIds = rows.map((r) => r.id);
    const approvalsMap = await this.resolveApprovals(decisionIds);
    const proposerIds = rows
      .map((r) => r.proposedById)
      .filter((id): id is string => id !== null);
    const proposerMap = await this.resolveParticipantNames(proposerIds);

    return rows.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      adrNumber: r.adrNumber,
      title: r.title,
      status: r.status as Decision['status'],
      context: r.context ?? undefined,
      decision: r.decision,
      rationale: r.rationale ?? undefined,
      alternatives: (r.alternatives as Decision['alternatives']) ?? [],
      approvers: approvalsMap.get(r.id) ?? [],
      proposedBy: r.proposedById ? proposerMap.get(r.proposedById) : undefined,
      createdAt: r.createdAt,
    }));
  }

  async getDecision(
    projectId: string,
    adrNumber: number
  ): Promise<Decision | null> {
    const rows = await this.db
      .select()
      .from(decisions)
      .where(
        and(
          eq(decisions.projectId, projectId),
          eq(decisions.adrNumber, adrNumber)
        )
      )
      .limit(1);

    if (rows.length === 0) return null;

    const r = rows[0];
    const approvalsMap = await this.resolveApprovals([r.id]);
    const proposerName = r.proposedById
      ? (await this.resolveParticipantNames([r.proposedById])).get(r.proposedById)
      : undefined;

    return {
      id: r.id,
      projectId: r.projectId,
      adrNumber: r.adrNumber,
      title: r.title,
      status: r.status as Decision['status'],
      context: r.context ?? undefined,
      decision: r.decision,
      rationale: r.rationale ?? undefined,
      alternatives: (r.alternatives as Decision['alternatives']) ?? [],
      approvers: approvalsMap.get(r.id) ?? [],
      proposedBy: proposerName,
      createdAt: r.createdAt,
    };
  }

  async updateDecisionVote(
    projectId: string,
    adrNumber: number,
    approverName: string,
    vote: 'approve' | 'reject' | 'abstain',
    comment?: string
  ): Promise<void> {
    // 1. Find the decision
    const decisionRows = await this.db
      .select({ id: decisions.id })
      .from(decisions)
      .where(
        and(
          eq(decisions.projectId, projectId),
          eq(decisions.adrNumber, adrNumber)
        )
      )
      .limit(1);

    if (decisionRows.length === 0) throw new Error('decision not found');
    const decisionId = decisionRows[0].id;

    // 2. Find participant by displayName
    const participantRows = await this.db
      .select({ id: participants.id, type: participants.type })
      .from(participants)
      .where(eq(participants.displayName, approverName))
      .limit(1);

    if (participantRows.length === 0) {
      throw new Error(`participant "${approverName}" not found`);
    }
    const participantId = participantRows[0].id;

    // 3. Upsert approval (ON CONFLICT UPDATE)
    await this.db
      .insert(decisionApprovals)
      .values({
        decisionId,
        participantId,
        vote,
        comment: comment ?? null,
      })
      .onConflictDoUpdate({
        target: [decisionApprovals.decisionId, decisionApprovals.participantId],
        set: {
          vote,
          comment: comment ?? null,
          votedAt: sql`now()`,
        },
      });

    // 4. Check if all approvals are 'approve' → mark decision as accepted
    const allApprovals = await this.db
      .select({ vote: decisionApprovals.vote })
      .from(decisionApprovals)
      .where(eq(decisionApprovals.decisionId, decisionId));

    const allApproved =
      allApprovals.length > 0 && allApprovals.every((a) => a.vote === 'approve');

    if (allApproved) {
      await this.db
        .update(decisions)
        .set({ status: 'accepted', decidedAt: sql`now()` })
        .where(eq(decisions.id, decisionId));
    }
  }

  // ──── Governance ───────────────────────────────────────────────

  async listActiveViolations(projectId: string): Promise<ActiveViolation[]> {
    const rows = await this.db
      .select()
      .from(violations)
      .where(
        and(
          eq(violations.projectId, projectId),
          eq(violations.status, 'active')
        )
      )
      .orderBy(desc(violations.firstDetectedAt));

    return rows.map((r) => ({
      id: r.id,
      ruleId: r.ruleId,
      severity: r.severity as ActiveViolation['severity'],
      message: r.message,
      firstDetectedAt: r.firstDetectedAt,
    }));
  }

  // ──── KPIs ─────────────────────────────────────────────────────

  async listKpiDefs(_projectId: string): Promise<KpiDef[]> {
    // KPI definitions live in manifest.yaml (file-first architecture).
    // No kpi_definitions table in DB yet.
    // TODO(Tuan 9): Read from manifest parser or add kpi_definitions table.
    return [];
  }

  async getKpiSeries(
    projectId: string,
    metric: string,
    sinceDays: number
  ): Promise<KpiPoint[]> {
    const cutoff = new Date(Date.now() - sinceDays * 86_400_000);

    const rows = await this.db
      .select({
        metricName: kpiMeasurements.metricName,
        value: kpiMeasurements.value,
        timestamp: kpiMeasurements.timestamp,
        unit: kpiMeasurements.unit,
      })
      .from(kpiMeasurements)
      .where(
        and(
          eq(kpiMeasurements.projectId, projectId),
          eq(kpiMeasurements.metricName, metric),
          gte(kpiMeasurements.timestamp, cutoff)
        )
      )
      .orderBy(asc(kpiMeasurements.timestamp));

    return rows.map((r) => ({
      metricName: r.metricName,
      value: r.value,
      timestamp: r.timestamp,
      unit: r.unit ?? undefined,
    }));
  }

  // ──── Knowledge (file-first — stubs) ──────────────────────────

  async listDocTree(_projectId: string): Promise<DocNode[]> {
    // Documents are markdown files on disk (file-first architecture).
    // The DB only tracks file versions, not content tree.
    // TODO(Tuan 9): Integrate with chokidar file index to build DocNode tree.
    return [];
  }

  async getDoc(_projectId: string, _path: string): Promise<DocContent | null> {
    // Same as listDocTree — file content comes from disk, not DB.
    // TODO(Tuan 9): Read file via validated path + gray-matter frontmatter.
    return null;
  }

  // ──── Activity ─────────────────────────────────────────────────

  async recentActivity(
    projectId: string,
    limit: number
  ): Promise<ActivityEvent[]> {
    const rows = await this.db
      .select({
        id: events.id,
        type: events.type,
        payload: events.payload,
        createdAt: events.createdAt,
        actorName: participants.displayName,
        actorEmoji: participants.avatarEmoji,
      })
      .from(events)
      .leftJoin(participants, eq(events.actorId, participants.id))
      .where(eq(events.projectId, projectId))
      .orderBy(desc(events.createdAt))
      .limit(limit);

    return rows.map((r) => {
      const payload = r.payload as Record<string, unknown> | null;
      return {
        id: r.id,
        type: r.type,
        actorName: r.actorName ?? undefined,
        actorEmoji: r.actorEmoji ?? undefined,
        message:
          (payload && typeof payload.message === 'string'
            ? payload.message
            : r.type) ?? r.type,
        createdAt: r.createdAt,
      };
    });
  }

  // ──── Private helpers ──────────────────────────────────────────

  /**
   * Resolve the "active" phase ID for each project.
   * Returns Map<projectId, phaseId>.
   */
  private async resolveActivePhases(
    projectIds: string[]
  ): Promise<Map<string, string>> {
    if (projectIds.length === 0) return new Map();

    const rows = await this.db
      .select({
        projectId: projectPhases.projectId,
        id: projectPhases.id,
      })
      .from(projectPhases)
      .where(
        and(
          sql`${projectPhases.projectId} IN (${sql.join(
            projectIds.map((id) => sql`${id}`),
            sql`, `
          )})`,
          eq(projectPhases.status, 'active')
        )
      );

    const map = new Map<string, string>();
    for (const r of rows) {
      // If multiple active phases, take the first (shouldn't happen)
      if (!map.has(r.projectId)) {
        map.set(r.projectId, r.id);
      }
    }
    return map;
  }

  /**
   * Resolve approvals for a list of decision IDs.
   * Returns Map<decisionId, approvers[]>.
   */
  private async resolveApprovals(
    decisionIds: string[]
  ): Promise<Map<string, Decision['approvers']>> {
    if (decisionIds.length === 0) return new Map();

    const rows = await this.db
      .select({
        decisionId: decisionApprovals.decisionId,
        vote: decisionApprovals.vote,
        comment: decisionApprovals.comment,
        displayName: participants.displayName,
        type: participants.type,
      })
      .from(decisionApprovals)
      .innerJoin(participants, eq(decisionApprovals.participantId, participants.id))
      .where(
        sql`${decisionApprovals.decisionId} IN (${sql.join(
          decisionIds.map((id) => sql`${id}`),
          sql`, `
        )})`
      );

    const map = new Map<string, Decision['approvers']>();
    for (const r of rows) {
      const list = map.get(r.decisionId) ?? [];
      list.push({
        name: r.displayName,
        type: r.type as 'human' | 'agent',
        vote: r.vote as 'approve' | 'reject' | 'abstain' | 'pending',
        comment: r.comment ?? undefined,
      });
      map.set(r.decisionId, list);
    }
    return map;
  }

  /**
   * Resolve display names for a list of participant IDs.
   * Returns Map<participantId, displayName>.
   */
  private async resolveParticipantNames(
    participantIds: string[]
  ): Promise<Map<string, string>> {
    if (participantIds.length === 0) return new Map();

    const uniqueIds = [...new Set(participantIds)];

    const rows = await this.db
      .select({
        id: participants.id,
        displayName: participants.displayName,
      })
      .from(participants)
      .where(
        sql`${participants.id} IN (${sql.join(
          uniqueIds.map((id) => sql`${id}`),
          sql`, `
        )})`
      );

    const map = new Map<string, string>();
    for (const r of rows) {
      map.set(r.id, r.displayName);
    }
    return map;
  }
}
