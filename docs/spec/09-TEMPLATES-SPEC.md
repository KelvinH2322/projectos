# 09 — Project Templates Specification

## Purpose

Templates encode the **structure + conventions** of a project type so new projects
start with sensible defaults instead of from scratch.

A template is a single JSON file that defines:
- Folder structure to create
- Files to scaffold (from markdown templates)
- Channels to create
- AI agents to install
- KPIs to track
- Initial documents (Master Plan, CLAUDE.md)

---

## Template File Schema

```typescript
// src/lib/templates/schema.ts
import { z } from 'zod';

export const TemplateSchema = z.object({
  // Metadata
  id: z.string(),                          // 'industrial-hardware'
  name: z.string(),                        // 'Industrial Hardware'
  version: z.string(),                     // '1.0.0' (semver)
  description: z.string(),
  author: z.string().optional(),
  tags: z.array(z.string()).optional(),    // ['hardware', 'plc', 'iot']
  iconEmoji: z.string().default('📁'),
  colorHex: z.string().default('#6366f1'),

  // Folder structure
  folderStructure: z.array(z.string()),
  // e.g., [".claude/", "docs/decisions/", "runtime/", "tests/"]

  // Files to create (path → template source)
  files: z.array(z.object({
    path: z.string(),                      // relative path
    template: z.string(),                  // template name (markdown source)
    variables: z.record(z.string()).optional(),  // {{PROJECT_NAME}} etc.
    onConflict: z.enum(['skip', 'overwrite', 'rename']).default('skip'),
  })),

  // Channels to create
  channels: z.array(z.object({
    name: z.string(),                      // 'tech-architecture'
    type: z.enum(['public', 'private']).default('public'),
    description: z.string().optional(),
    pinnedDocs: z.array(z.string()).optional(),  // ['CLAUDE.md']
  })),

  // AI agents to install
  agents: z.array(z.object({
    id: z.string(),                        // 'cto-agent'
    skillFile: z.string(),                 // 'agents/cto-agent.md'
    model: z.string().optional(),          // override default model
    costBudgetMonthlyUsd: z.number().optional(),
    autoSubscribeChannels: z.array(z.string()).optional(),
  })),

  // Skills (ECC, custom)
  skills: z.array(z.object({
    id: z.string(),
    source: z.enum(['builtin', 'url', 'local-path']),
    location: z.string(),                  // url or path
  })).optional(),

  // KPIs to track
  kpis: z.array(z.object({
    name: z.string(),                      // 'spi'
    label: z.string(),                     // 'Schedule Performance Index'
    unit: z.string(),                      // 'ratio'
    target: z.string(),                    // '>0.9'
    alertThreshold: z.number().optional(),
    chartType: z.enum(['line', 'bar', 'gauge']).default('line'),
  })),

  // Default sprint config
  sprint: z.object({
    durationDays: z.number().default(14),
    initialVelocity: z.number().default(20),
    enableQualityGates: z.boolean().default(true),
    qualityGates: z.array(z.string()).optional(),
  }),

  // Default risk categories
  riskCategories: z.array(z.string()).optional(),

  // Initial decisions (ADRs) to scaffold
  initialAdrs: z.array(z.object({
    number: z.number(),
    title: z.string(),
    template: z.string(),
  })).optional(),

  // Hooks (commands to run after creation)
  postCreateCommands: z.array(z.string()).optional(),

  // Validation rules
  requiredEnv: z.array(z.string()).optional(),
  // e.g., ['ANTHROPIC_API_KEY']
});

export type Template = z.infer<typeof TemplateSchema>;
```

---

## Built-in Templates

### Template 1: Industrial Hardware (used by ViPLC)

```json
{
  "id": "industrial-hardware",
  "name": "Industrial Hardware",
  "version": "1.0.0",
  "description": "PLC, embedded systems, safety-critical devices with certification path",
  "tags": ["hardware", "plc", "iot", "industrial"],
  "iconEmoji": "⚙️",
  "colorHex": "#dc2626",

  "folderStructure": [
    ".claude/",
    ".claude/skills/",
    ".claude/agents/",
    ".claude/hooks/",
    "docs/standards/",
    "docs/decisions/",
    "docs/vn-market/",
    "docs/certification/",
    "docs/pmo/",
    "docs/finance/",
    "docs/sprints/",
    "docs/standups/",
    "docs/product/",
    "docs/competitive/",
    "runtime/",
    "editor/",
    "protocols/",
    "hal/",
    "tests/unit/",
    "tests/integration/",
    "tests/latency/",
    "tests/compliance/",
    "tests/protocol/",
    "tests/emc-precheck/",
    "tests/stress/",
    "tests/fuzz/",
    "hardware/",
    "tools/"
  ],

  "files": [
    {
      "path": "CLAUDE.md",
      "template": "industrial/claude-md",
      "variables": {"PROJECT_NAME": "{{name}}"}
    },
    {
      "path": "MASTER_PLAN.md",
      "template": "industrial/master-plan"
    },
    {
      "path": ".gitignore",
      "template": "common/gitignore-industrial"
    },
    {
      "path": "docs/pmo/risk-register.md",
      "template": "industrial/risk-register"
    },
    {
      "path": "docs/pmo/gantt.md",
      "template": "industrial/gantt"
    },
    {
      "path": "docs/pmo/kpi-dashboard.md",
      "template": "industrial/kpi-dashboard"
    },
    {
      "path": "docs/finance/budget-categories.md",
      "template": "industrial/budget-categories"
    },
    {
      "path": "docs/finance/burn-rate.md",
      "template": "common/burn-rate"
    }
  ],

  "channels": [
    {
      "name": "general",
      "description": "Project-wide announcements"
    },
    {
      "name": "tech-architecture",
      "description": "System design, RT discussions, hardware",
      "pinnedDocs": ["docs/decisions/ADR-001-os-choice.md"]
    },
    {
      "name": "market",
      "description": "Customer feedback, competitive analysis"
    },
    {
      "name": "finance",
      "description": "Budget, EVM, cash flow"
    },
    {
      "name": "certs",
      "description": "Certification process tracking"
    },
    {
      "name": "decisions",
      "description": "ADR proposals and discussions"
    }
  ],

  "agents": [
    {
      "id": "cto-agent",
      "skillFile": "agents/industrial/cto-agent.md",
      "model": "claude-sonnet-4-6",
      "costBudgetMonthlyUsd": 100,
      "autoSubscribeChannels": ["tech-architecture", "decisions"]
    },
    {
      "id": "cpo-agent",
      "skillFile": "agents/industrial/cpo-agent.md",
      "model": "claude-sonnet-4-6",
      "costBudgetMonthlyUsd": 60,
      "autoSubscribeChannels": ["market"]
    },
    {
      "id": "cqo-agent",
      "skillFile": "agents/industrial/cqo-agent.md",
      "model": "claude-opus-4",
      "costBudgetMonthlyUsd": 80,
      "autoSubscribeChannels": ["certs", "decisions"]
    },
    {
      "id": "cfo-agent",
      "skillFile": "agents/industrial/cfo-agent.md",
      "model": "claude-sonnet-4-6",
      "costBudgetMonthlyUsd": 40,
      "autoSubscribeChannels": ["finance"]
    },
    {
      "id": "pmo-agent",
      "skillFile": "agents/industrial/pmo-agent.md",
      "model": "claude-sonnet-4-6",
      "costBudgetMonthlyUsd": 60,
      "autoSubscribeChannels": ["general"]
    }
  ],

  "skills": [
    {"id": "ecc", "source": "builtin", "location": "ecc"}
  ],

  "kpis": [
    {"name": "spi", "label": "Schedule Performance Index", "unit": "ratio", "target": ">0.9", "alertThreshold": 0.85, "chartType": "line"},
    {"name": "cpi", "label": "Cost Performance Index", "unit": "ratio", "target": ">0.95", "alertThreshold": 0.90, "chartType": "line"},
    {"name": "latency_p99", "label": "Latency p99", "unit": "µs", "target": "<500", "alertThreshold": 400, "chartType": "line"},
    {"name": "test_coverage", "label": "Test Coverage", "unit": "percent", "target": ">80", "chartType": "gauge"},
    {"name": "open_p0_bugs", "label": "Open P0 Bugs", "unit": "count", "target": "0", "alertThreshold": 1, "chartType": "bar"},
    {"name": "runway_months", "label": "Cash Runway", "unit": "months", "target": ">6", "alertThreshold": 6, "chartType": "gauge"}
  ],

  "sprint": {
    "durationDays": 14,
    "initialVelocity": 22,
    "enableQualityGates": true,
    "qualityGates": [
      "code-quality",
      "rt-performance",
      "protocol-conformance",
      "integration-stability",
      "documentation"
    ]
  },

  "riskCategories": [
    "Technical",
    "Compliance",
    "Market",
    "Resource",
    "Financial",
    "Schedule",
    "Security"
  ],

  "initialAdrs": [
    {"number": 1, "title": "Operating System Choice", "template": "industrial/adr-os-choice"},
    {"number": 2, "title": "Process Image Architecture", "template": "industrial/adr-process-image"},
    {"number": 3, "title": "Hardware Roadmap", "template": "industrial/adr-hw-roadmap"}
  ],

  "postCreateCommands": [
    "git init",
    "git add .",
    "git commit -m 'chore: initial scaffold from industrial-hardware template'"
  ],

  "requiredEnv": ["ANTHROPIC_API_KEY"]
}
```

### Template 2: SaaS Web App

```json
{
  "id": "saas-web-app",
  "name": "SaaS Web App",
  "version": "1.0.0",
  "description": "Web-first SaaS product with subscription model",
  "tags": ["saas", "web", "b2b", "subscription"],
  "iconEmoji": "💻",
  "colorHex": "#6366f1",

  "folderStructure": [
    ".claude/",
    "docs/decisions/",
    "docs/product/",
    "docs/finance/",
    "docs/sprints/",
    "docs/customers/",
    "docs/competitive/",
    "src/",
    "tests/"
  ],

  "files": [
    {"path": "CLAUDE.md", "template": "saas/claude-md"},
    {"path": "MASTER_PLAN.md", "template": "saas/master-plan"},
    {"path": "docs/product/icp.md", "template": "saas/icp"},
    {"path": "docs/pmo/kpi-dashboard.md", "template": "saas/kpi-dashboard"}
  ],

  "channels": [
    {"name": "general"},
    {"name": "tech", "description": "Architecture, scaling, infra"},
    {"name": "product", "description": "Features, UX, customer feedback"},
    {"name": "growth", "description": "Acquisition, retention, metrics"},
    {"name": "decisions"}
  ],

  "agents": [
    {"id": "cto-agent", "skillFile": "agents/saas/cto-agent.md", "model": "claude-sonnet-4-6"},
    {"id": "cpo-agent", "skillFile": "agents/saas/cpo-agent.md", "model": "claude-sonnet-4-6"},
    {"id": "cfo-agent", "skillFile": "agents/saas/cfo-agent.md", "model": "claude-sonnet-4-6"},
    {"id": "pmo-agent", "skillFile": "agents/saas/pmo-agent.md", "model": "claude-sonnet-4-6"}
  ],

  "kpis": [
    {"name": "mrr", "label": "Monthly Recurring Revenue", "unit": "usd", "chartType": "line"},
    {"name": "cac", "label": "Customer Acquisition Cost", "unit": "usd"},
    {"name": "ltv", "label": "Lifetime Value", "unit": "usd"},
    {"name": "churn_rate", "label": "Monthly Churn", "unit": "percent", "target": "<5", "alertThreshold": 7},
    {"name": "nps", "label": "Net Promoter Score", "unit": "score", "target": ">40"},
    {"name": "dau_mau", "label": "DAU/MAU Ratio", "unit": "ratio", "target": ">0.4"}
  ],

  "sprint": {
    "durationDays": 7,
    "initialVelocity": 15,
    "enableQualityGates": false
  },

  "riskCategories": [
    "Technical",
    "Market",
    "Competition",
    "Financial",
    "Customer",
    "Security"
  ]
}
```

### Template 3: Consulting Engagement

```json
{
  "id": "consulting",
  "name": "Consulting Engagement",
  "version": "1.0.0",
  "description": "Per-client project with time tracking and deliverables",
  "tags": ["consulting", "services", "client"],
  "iconEmoji": "💼",
  "colorHex": "#f59e0b",

  "folderStructure": [
    ".claude/",
    "docs/sow/",
    "docs/deliverables/",
    "docs/meeting-notes/",
    "docs/invoices/",
    "src/"
  ],

  "channels": [
    {"name": "general"},
    {"name": "client-comms", "type": "private", "description": "Client-facing"},
    {"name": "internal", "type": "private"},
    {"name": "deliverables"}
  ],

  "agents": [
    {"id": "pmo-agent", "skillFile": "agents/consulting/pmo-agent.md"},
    {"id": "cfo-agent", "skillFile": "agents/consulting/cfo-agent.md"},
    {"id": "cpo-agent", "skillFile": "agents/consulting/cpo-agent.md"}
  ],

  "kpis": [
    {"name": "billable_hours_weekly", "label": "Billable Hours/Week", "unit": "hours", "target": ">25"},
    {"name": "project_margin", "label": "Project Margin", "unit": "percent", "target": ">40"},
    {"name": "client_satisfaction", "label": "Client NPS", "unit": "score", "target": ">8"},
    {"name": "invoice_aging_days", "label": "Invoice Aging", "unit": "days", "target": "<30"}
  ],

  "sprint": {
    "durationDays": 7,
    "initialVelocity": 20
  }
}
```

---

## Template Engine

```typescript
// src/lib/templates/engine.ts

export async function createProjectFromTemplate(params: {
  workspaceId: string;
  templateId: string;
  projectName: string;
  projectSlug: string;
  folderPath: string;
  variables?: Record<string, string>;
}): Promise<Project> {
  const template = await loadTemplate(params.templateId);

  // 1. Validate
  validateTemplate(template);
  validateFolderPath(params.folderPath);

  // 2. Check required env vars
  for (const envVar of template.requiredEnv ?? []) {
    if (!process.env[envVar]) {
      throw new Error(`Missing required env var: ${envVar}`);
    }
  }

  // 3. Create project DB row
  const [project] = await db.insert(projects).values({
    workspaceId: params.workspaceId,
    name: params.projectName,
    slug: params.projectSlug,
    folderPath: params.folderPath,
    templateId: template.id,
    iconEmoji: template.iconEmoji,
    colorHex: template.colorHex,
  }).returning();

  // 4. Create folder structure
  for (const dir of template.folderStructure) {
    await fs.mkdir(path.join(params.folderPath, dir), { recursive: true });
  }

  // 5. Scaffold files
  const variables = {
    PROJECT_NAME: params.projectName,
    PROJECT_SLUG: params.projectSlug,
    CREATED_DATE: new Date().toISOString().slice(0, 10),
    ...params.variables,
  };

  for (const fileSpec of template.files) {
    const templateContent = await loadTemplateMarkdown(fileSpec.template);
    const rendered = renderTemplate(templateContent, {
      ...variables,
      ...fileSpec.variables,
    });

    const absolutePath = path.join(params.folderPath, fileSpec.path);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });

    const exists = await fs.access(absolutePath).then(() => true).catch(() => false);
    if (exists && fileSpec.onConflict === 'skip') continue;
    if (exists && fileSpec.onConflict === 'rename') {
      await fs.rename(absolutePath, `${absolutePath}.bak`);
    }

    await fs.writeFile(absolutePath, rendered, 'utf-8');
  }

  // 6. Create channels
  for (const channelSpec of template.channels) {
    await db.insert(channels).values({
      projectId: project.id,
      name: channelSpec.name,
      type: channelSpec.type ?? 'public',
      description: channelSpec.description,
    });
  }

  // 7. Install agents
  for (const agentSpec of template.agents) {
    const skillContent = await loadAgentSkill(agentSpec.skillFile);
    await fs.writeFile(
      path.join(params.folderPath, '.claude/skills', `${agentSpec.id}/SKILL.md`),
      skillContent,
      'utf-8'
    );
    // Register in DB
    await registerAgent({
      projectId: project.id,
      agentId: agentSpec.id,
      ...agentSpec,
    });
  }

  // 8. Install ECC + other skills
  for (const skillSpec of template.skills ?? []) {
    await installSkill(project.id, skillSpec);
  }

  // 9. Register KPIs
  for (const kpi of template.kpis) {
    await registerKpi({ projectId: project.id, ...kpi });
  }

  // 10. Create initial ADRs
  for (const adr of template.initialAdrs ?? []) {
    const adrContent = await loadAdrTemplate(adr.template);
    const rendered = renderTemplate(adrContent, variables);
    const adrPath = `docs/decisions/ADR-${String(adr.number).padStart(3, '0')}-${slugify(adr.title)}.md`;
    await fs.writeFile(path.join(params.folderPath, adrPath), rendered, 'utf-8');
  }

  // 11. Run post-create commands
  for (const cmd of template.postCreateCommands ?? []) {
    await runShellInDir(cmd, params.folderPath);
  }

  // 12. Start file watcher
  await startWatcherForProject(project.id, params.folderPath);

  // 13. Post welcome message in #general
  await postToChannel(project.id, 'general', {
    authorType: 'system',
    content: `🎉 Project **${params.projectName}** created from **${template.name}** template!\n\n` +
             `Get started: explore the [Master Plan](./MASTER_PLAN.md) and [CLAUDE.md](./CLAUDE.md).\n` +
             `5 AI Executive Agents are ready to help. @mention them anywhere.`,
  });

  return project;
}

function renderTemplate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => variables[key] ?? `{{${key}}}`);
}
```

---

## Template Marketplace (Future)

Phase 3+ feature: community-contributed templates.

```
Template URL format:
  github://username/repo/path/to/template.json
  npm://@org/projectos-templates
  https://templates.projectos.dev/industrial-hardware

Install:
  projectos template install github://user/my-template/template.json
```

---

## Save Current Project as Template

```typescript
// projectsRouter.saveAsTemplate
export async function saveProjectAsTemplate(params: {
  projectId: string;
  templateName: string;
  templateSlug: string;
  includeData: boolean;  // include current sprints/risks/etc?
}): Promise<Template> {
  const project = await getProject(params.projectId);

  const template: Template = {
    id: params.templateSlug,
    name: params.templateName,
    version: '1.0.0',
    description: `Custom template from ${project.name}`,
    iconEmoji: project.iconEmoji,
    colorHex: project.colorHex,

    folderStructure: await scanFolderStructure(project.folderPath),
    files: await snapshotFiles(project.folderPath, params.includeData),
    channels: await snapshotChannels(project.id),
    agents: await snapshotAgents(project.id),
    kpis: await snapshotKpis(project.id),
    sprint: { durationDays: 14, initialVelocity: 20 },
  };

  await db.insert(templates).values({
    name: template.name,
    slug: template.id,
    description: template.description,
    config: template,
    isBuiltin: false,
  });

  return template;
}
```
