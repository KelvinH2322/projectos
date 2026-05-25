/**
 * ProjectStore — DB-agnostic interface for the Project View tabs.
 *
 * V1B Tuần 5: InMemoryProjectStore used everywhere.
 * V1B Tuần 6: bind to Drizzle queries.
 */

import type {
  ProjectSummary,
  Workspace,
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

export interface ProjectStore {
  // Workspace + multi-project (Vòng 2)
  listWorkspaces(): Promise<Workspace[]>;
  getWorkspace(slug: string): Promise<Workspace | null>;
  listProjects(workspaceId?: string): Promise<ProjectSummary[]>;
  // Single project
  getProject(slug: string): Promise<ProjectSummary | null>;
  listPhases(projectId: string): Promise<Phase[]>;
  listTasks(projectId: string): Promise<Task[]>;
  listDecisions(projectId: string): Promise<Decision[]>;
  getDecision(projectId: string, adrNumber: number): Promise<Decision | null>;
  updateDecisionVote(
    projectId: string,
    adrNumber: number,
    approverName: string,
    vote: 'approve' | 'reject' | 'abstain',
    comment?: string
  ): Promise<void>;
  listActiveViolations(projectId: string): Promise<ActiveViolation[]>;
  listKpiDefs(projectId: string): Promise<KpiDef[]>;
  getKpiSeries(projectId: string, metric: string, sinceDays: number): Promise<KpiPoint[]>;
  listDocTree(projectId: string): Promise<DocNode[]>;
  getDoc(projectId: string, path: string): Promise<DocContent | null>;
  recentActivity(projectId: string, limit: number): Promise<ActivityEvent[]>;
}

// ────────────────────────────────────────────────────────────────────
// InMemoryProjectStore
// ────────────────────────────────────────────────────────────────────

interface Seed {
  project: ProjectSummary;
  phases: Phase[];
  tasks: Task[];
  decisions: Decision[];
  violations: ActiveViolation[];
  kpiDefs: KpiDef[];
  kpiSeries: Record<string, KpiPoint[]>;
  docs: DocNode[];
  docContents: Record<string, DocContent>;
  activity: ActivityEvent[];
}

export class InMemoryProjectStore implements ProjectStore {
  private seeds = new Map<string, Seed>();
  private workspaces = new Map<string, Workspace>();

  __seed(s: Seed): void {
    this.seeds.set(s.project.slug, s);
  }

  __seedWorkspace(w: Workspace): void {
    this.workspaces.set(w.slug, w);
  }

  private findBySlug(slug: string): Seed | undefined {
    return this.seeds.get(slug);
  }

  private findById(projectId: string): Seed | undefined {
    for (const s of this.seeds.values()) {
      if (s.project.id === projectId) return s;
    }
    return undefined;
  }

  async listWorkspaces(): Promise<Workspace[]> {
    return [...this.workspaces.values()];
  }

  async getWorkspace(slug: string): Promise<Workspace | null> {
    return this.workspaces.get(slug) ?? null;
  }

  async listProjects(workspaceId?: string): Promise<ProjectSummary[]> {
    const projects = [...this.seeds.values()].map((s) => s.project);
    if (!workspaceId) return projects;
    return projects.filter((p) => p.workspaceId === workspaceId);
  }

  async getProject(slug: string): Promise<ProjectSummary | null> {
    return this.findBySlug(slug)?.project ?? null;
  }

  async listPhases(projectId: string): Promise<Phase[]> {
    const s = this.findById(projectId);
    return s ? [...s.phases].sort((a, b) => a.order - b.order) : [];
  }

  async listTasks(projectId: string): Promise<Task[]> {
    const s = this.findById(projectId);
    return s ? [...s.tasks] : [];
  }

  async listDecisions(projectId: string): Promise<Decision[]> {
    const s = this.findById(projectId);
    return s
      ? [...s.decisions].sort((a, b) => b.adrNumber - a.adrNumber)
      : [];
  }

  async getDecision(
    projectId: string,
    adrNumber: number
  ): Promise<Decision | null> {
    const s = this.findById(projectId);
    return s?.decisions.find((d) => d.adrNumber === adrNumber) ?? null;
  }

  async updateDecisionVote(
    projectId: string,
    adrNumber: number,
    approverName: string,
    vote: 'approve' | 'reject' | 'abstain',
    comment?: string
  ): Promise<void> {
    const s = this.findById(projectId);
    if (!s) throw new Error('project not found');
    const d = s.decisions.find((x) => x.adrNumber === adrNumber);
    if (!d) throw new Error('decision not found');
    const existing = d.approvers.find((a) => a.name === approverName);
    if (existing) {
      existing.vote = vote;
      if (comment !== undefined) existing.comment = comment;
    } else {
      d.approvers.push({
        name: approverName,
        type: 'human',
        vote,
        comment,
      });
    }
    // If unanimous approve from humans → mark accepted (simplified V1)
    const allApproved = d.approvers.every((a) => a.vote === 'approve');
    if (allApproved && d.approvers.length > 0) {
      d.status = 'accepted';
    }
  }

  async listActiveViolations(projectId: string): Promise<ActiveViolation[]> {
    const s = this.findById(projectId);
    return s ? [...s.violations] : [];
  }

  async listKpiDefs(projectId: string): Promise<KpiDef[]> {
    const s = this.findById(projectId);
    return s ? [...s.kpiDefs] : [];
  }

  async getKpiSeries(
    projectId: string,
    metric: string,
    sinceDays: number
  ): Promise<KpiPoint[]> {
    const s = this.findById(projectId);
    if (!s) return [];
    const cutoff = Date.now() - sinceDays * 86_400_000;
    return (s.kpiSeries[metric] ?? []).filter(
      (p) => p.timestamp.getTime() >= cutoff
    );
  }

  async listDocTree(projectId: string): Promise<DocNode[]> {
    const s = this.findById(projectId);
    return s ? s.docs : [];
  }

  async getDoc(
    projectId: string,
    path: string
  ): Promise<DocContent | null> {
    const s = this.findById(projectId);
    return s?.docContents[path] ?? null;
  }

  async recentActivity(
    projectId: string,
    limit: number
  ): Promise<ActivityEvent[]> {
    const s = this.findById(projectId);
    if (!s) return [];
    return [...s.activity]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
}
