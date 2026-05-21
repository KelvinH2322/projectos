# 06 — Manifest & File Conventions

## Cốt lõi

**Files = source of truth.** DB là mirror. Markdown files (đặc biệt `manifest.yaml`) là nơi config + state thực sự sống.

Logic flow:
1. Admin edit `manifest.yaml` → ProjectOS detect (chokidar) → parse → mirror vào DB
2. Agent qua MCP gọi tool `update_manifest(...)` → ProjectOS write file → chokidar detect → parse → DB update
3. Claude Code (out-of-band) edit file → cũng được detect → DB update

Mọi đường vào đều đi qua **chokidar → parser → DB writer**. Không ai bypass.

---

## Project Folder Convention

```
~/your-project/                       ← User chọn folder bất kỳ
├── manifest.yaml                     ← ★ CỐT LÕI: config + state declared
├── README.md                         ← Project description (visible in UI)
├── CLAUDE.md                         ← Persistent context for Claude Code (kept)
├── AGENTS.md                         ← Cross-tool notice (optional)
│
├── docs/                             ← Knowledge base
│   ├── decisions/                    ← ADRs (markdown)
│   │   ├── ADR-001-os-choice.md
│   │   ├── ADR-002-process-image.md
│   │   └── ...
│   ├── standards/                    ← Reference docs (PMP, IEC, ...)
│   ├── pmo/                          ← PMO artifacts (optional)
│   │   ├── risk-register.md
│   │   ├── kpi-dashboard.md          ← Markdown view of KPIs
│   │   └── gantt.md
│   └── (arbitrary subdirs)           ← Free-form
│
├── timeline/                         ← Append-only event diary (optional)
│   ├── 2026-05/                      ← Bucketed by month
│   │   ├── 21-foundation-day.md
│   │   └── ...
│   └── ...
│
└── .projectos/                       ← Machine-readable mirror (auto-gen)
    ├── audit.jsonl                    (append-only, sync với events table)
    ├── state.json                     (current snapshot)
    ├── participants.json              (active members)
    └── cache/                          (parsed manifest cache, etc.)
```

**.projectos/ is GIT-IGNORED.** It's regenerated from DB + files. Treat as cache.

**docs/, timeline/, manifest.yaml, README.md, CLAUDE.md = committed.** These are project canon.

---

## manifest.yaml — Full Schema

This is the **most important file** in any ProjectOS project.

```yaml
# ~/your-project/manifest.yaml
# Project config + governance + roles + phases declarations

version: 1                            # spec version
project:
  name: "ViPLC"
  description: "Industrial PLC made in Vietnam"
  start_date: 2026-05-20
  end_date: 2028-05-20                # optional
  status: active                       # active | paused | archived
  icon: "⚙️"
  color: "#dc2626"
  timezone: "Asia/Ho_Chi_Minh"

# ──────────────────────────────────────────────────────────────────
# PARTICIPANTS — humans + agents
# ──────────────────────────────────────────────────────────────────
participants:
  humans:
    - email: khoah@example.com
      display_name: "Khoa"
      roles: [admin, member]

  agents:
    - slug: pmo_advisor_claude_desktop
      display_name: "PMO Advisor (via Claude Desktop)"
      vendor: anthropic
      roles: [pmo_advisor]
      # ★ CRITICAL: declare which roles this agent is PRIMARY for.
      # When user @mentions a role, only the primary agent gets notified.
      # If primary offline > 5 minutes, secondary takes over automatically.
      role_primary_for: [pmo_advisor]
      # API key generated on first save, stored in DB only

    - slug: pmo_advisor_backup
      display_name: "PMO Advisor (Cursor, backup)"
      vendor: cursor
      roles: [pmo_advisor]
      # NOT primary — only fires if primary offline > 5 min
      # Prevents duplicate replies when multiple agents share a role.

    - slug: qa_reviewer_cursor
      display_name: "QA Reviewer (Cursor)"
      vendor: cursor
      roles: [qa_reviewer]
      role_primary_for: [qa_reviewer]

    - slug: architect_claude_code
      display_name: "Architect (Claude Code)"
      vendor: anthropic
      roles: [architect, code_reviewer]
      role_primary_for: [architect, code_reviewer]
      restrictions:
        - "Only review architecture in docs/architecture/**"
        - "Cannot vote on non-architecture decisions"

# ──────────────────────────────────────────────────────────────────
# PHASES — PMP phase model
# ──────────────────────────────────────────────────────────────────
phases:
  - id: foundation
    order: 1
    name: "Foundation"
    description: "Setup tooling, basic schema, dev environment"
    status: completed                  # planned | active | transitioning | completed
    started_at: 2026-05-20
    completed_at: 2026-06-03
    deliverable_criteria:
      required_task_tags: [setup, foundation]
      coverage_min: 70

  - id: protocols_core
    order: 2
    name: "Protocols Core"
    description: "Modbus, OPC-UA, MQTT working"
    status: active
    started_at: 2026-06-04
    deliverable_criteria:
      required_task_tags: [protocol-core]
      required_decisions: [10, 11, 12]   # ADR numbers
      coverage_min: 80
    lead_measures:
      - name: protocol_conformance_pass_rate
        target: ">=90"
        trend: "stable_or_increasing"
      - name: open_p0_bugs
        target: "<=0"

  - id: industrial_ethernet
    order: 3
    name: "Industrial Ethernet"
    description: "EtherCAT, PROFINET, EtherNet/IP"
    status: planned
    # ...

# ──────────────────────────────────────────────────────────────────
# CHANNELS — communication setup
# ──────────────────────────────────────────────────────────────────
channels:
  - name: general
    type: discussion
    description: "Project-wide discussion"

  - name: pmo
    type: role
    associated_role: pmo_advisor
    description: "PMO Advisor feed — violations + advice"

  - name: qa
    type: role
    associated_role: qa_reviewer

  - name: architecture
    type: discussion

  - name: decisions
    type: discussion
    description: "ADR proposals + discussions"

# ──────────────────────────────────────────────────────────────────
# CUSTOM ROLES (optional, beyond 6 built-ins)
# ──────────────────────────────────────────────────────────────────
custom_roles:
  - slug: hardware_safety_reviewer
    name: "Hardware Safety Reviewer"
    description: "Reviews hardware safety per IEC 61508"
    extends: qa_reviewer
    additional_permissions:
      - "documents:certifications/*:read"
      - "documents:certifications/*:propose"
    prompt_template: |
      You are a hardware safety reviewer for project {{project.name}}.

      Mission: Ensure all hardware decisions comply with IEC 61508
      (functional safety) and IEC 61131-2 (PLC equipment).

      When reviewing:
      1. Check SIL classification of affected components
      2. Verify fail-safe behavior documented
      3. Block any decision touching safety-critical code without SIL2+ analysis
      4. Output: structured findings with PMBoK + IEC references
    constraints:
      - "Cannot vote on decisions outside safety/compliance domain"
      - "Block (not just warn) when SIL gap detected"

# ──────────────────────────────────────────────────────────────────
# GOVERNANCE — engine config
# ──────────────────────────────────────────────────────────────────
governance:
  enabled: true
  evaluator:
    interval_minutes: 5
    suppress_in_first_days: 7         # don't fire for brand-new project

  wip_limits:
    default: 3
    by_role:
      admin: 5
      pmo_advisor: 1
    by_participant:
      "khoah@example.com": 5           # founder

  decision_latency:
    threshold_days: 7
    severity_after_days:
      - { days: 7, severity: warning }
      - { days: 14, severity: critical }
    escalate_to: [admin]

  output_activity:
    window: "7d"
    min_deliverables: 1

  lead_measure:
    require_data_after_phase_days: 7

  # Disable individual rules if needed
  # disabled_rules: [lead_measure]

# ──────────────────────────────────────────────────────────────────
# KPI DEFINITIONS — what metrics this project tracks
# ──────────────────────────────────────────────────────────────────
kpis:
  - name: test_coverage
    label: "Test Coverage"
    unit: percent
    target: ">=80"
    chart_type: line

  - name: open_p0_bugs
    label: "Open P0 Bugs"
    unit: count
    target: "0"
    alert_threshold: 1
    chart_type: bar

  - name: latency_p99
    label: "Latency p99"
    unit: "µs"
    target: "<=500"
    chart_type: line

  - name: protocol_conformance_pass_rate
    label: "Protocol Conformance"
    unit: percent
    target: ">=90"
    chart_type: gauge

  - name: spi
    label: "Schedule Performance Index"
    unit: ratio
    target: ">=0.9"
    chart_type: line

  - name: cpi
    label: "Cost Performance Index"
    unit: ratio
    target: ">=0.95"
    chart_type: line

# ──────────────────────────────────────────────────────────────────
# INTEGRATIONS — optional connections to external systems
# ──────────────────────────────────────────────────────────────────
integrations:
  git:
    auto_commit: true
    commit_template: "{action}({path}): {summary}"
  notifications:
    email:
      enabled: false
    pushover:
      enabled: false

# ──────────────────────────────────────────────────────────────────
# MCP — server config
# ──────────────────────────────────────────────────────────────────
mcp:
  transports: [stdio, http]
  http:
    base_url: "https://projectos.yourdomain.com/mcp"
    require_oauth: false              # V1: API key
  expose:
    resources: true
    tools: true
    prompts: true                      # role templates available

# ──────────────────────────────────────────────────────────────────
# METADATA (free-form, for project-specific things)
# ──────────────────────────────────────────────────────────────────
metadata:
  domain: "industrial_hardware"
  certifications_target: [CE, UL, TCVN]
  vendor_id_profinet: "TBD"
```

---

## Manifest Schema Validation

Use Zod schema in `src/lib/manifest/schema.ts`:

```typescript
import { z } from 'zod';

export const ManifestSchema = z.object({
  version: z.literal(1),
  project: z.object({
    name: z.string().min(1).max(100),
    description: z.string().optional(),
    start_date: z.string().optional(),  // ISO date
    end_date: z.string().optional(),
    status: z.enum(['active', 'paused', 'archived']),
    icon: z.string().optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    timezone: z.string().default('UTC'),
  }),
  participants: z.object({
    humans: z.array(HumanParticipantSchema).default([]),
    agents: z.array(AgentParticipantSchema).default([]),
  }),
  phases: z.array(PhaseSchema).min(1),
  channels: z.array(ChannelSchema).default([]),
  custom_roles: z.array(CustomRoleSchema).default([]),
  governance: GovernanceSchema.default({}),
  kpis: z.array(KpiSchema).default([]),
  integrations: z.record(z.unknown()).default({}),
  mcp: McpConfigSchema.default({}),
  metadata: z.record(z.unknown()).default({}),
});

export type Manifest = z.infer<typeof ManifestSchema>;
```

Parser flow:
1. Read file
2. Parse YAML
3. Zod validate
4. If invalid → write error to `.projectos/errors.log` + UI shows red banner with details
5. If valid → diff against DB, apply changes (upsert)

---

## .projectos/state.json — Machine-readable snapshot

Generated by ProjectOS server after every successful manifest parse. Contains:

```json
{
  "manifestSha": "abc123...",
  "lastUpdated": "2026-05-21T16:00:00Z",
  "currentPhase": "protocols_core",
  "kpiSnapshot": {
    "test_coverage": { "value": 82, "timestamp": "..." },
    "open_p0_bugs": { "value": 0, "timestamp": "..." }
  },
  "activeViolations": [
    { "rule": "wip_limit", "severity": "warning", "message": "..." }
  ],
  "pendingDecisions": 2,
  "openTasks": 14,
  "completedDeliverablesThisWeek": 3,
  "participants": {
    "humans": 1,
    "agents": 3
  }
}
```

Used by Web UI for fast dashboard (no DB roundtrip for read-only views) and by MCP `projectos://projects/X/state` resource (cached).

---

## .projectos/audit.jsonl — Append-only event mirror

Every event in DB is also appended here for human readability + git history:

```
{"ts":"2026-05-21T16:00:00Z","type":"task_started","actor":"khoah","task_id":"VPC-042"}
{"ts":"2026-05-21T16:05:00Z","type":"rule_violation","rule":"wip_limit","severity":"warning"}
{"ts":"2026-05-21T16:10:00Z","type":"advice_posted","by":"pmo_advisor_claude_desktop","violation_id":"..."}
```

Why? Backup safety. If DB lost, audit.jsonl can rebuild events table.
Plus: `git log -p .projectos/audit.jsonl` shows project history forever.

---

## .projectos/participants.json — Current member list

```json
{
  "humans": [
    {
      "id": "uuid",
      "email": "khoah@example.com",
      "display_name": "Khoa",
      "roles": ["admin", "member"],
      "last_seen": "2026-05-21T16:00:00Z"
    }
  ],
  "agents": [
    {
      "id": "uuid",
      "slug": "pmo_advisor_claude_desktop",
      "display_name": "PMO Advisor",
      "vendor": "anthropic",
      "roles": ["pmo_advisor"],
      "api_key_prefix": "pat_abc1...",
      "last_seen": "2026-05-21T15:55:00Z",
      "status": "connected"
    }
  ]
}
```

---

## File Watcher Rules

Watch list (precisely scoped to avoid inotify exhaustion):

```typescript
const WATCH_PATTERNS = [
  'manifest.yaml',
  'README.md',
  'CLAUDE.md',
  'docs/**/*.md',
  'timeline/**/*.md',
  '.projectos/state.json',           // for cross-process notifications
];

const IGNORE_PATTERNS = [
  'node_modules/**',
  '.git/**',
  'build/**',
  'dist/**',
  '.next/**',
  '*.log',
  '.projectos/cache/**',
  '.projectos/audit.jsonl',           // we WRITE this, don't react to changes
];
```

On change → debounce **1000ms** (stabilityThreshold) → parse with mutex → diff → DB update → publish MCP notification.

---

## Concurrent Edit Safety (CRITICAL)

Manifest.yaml và markdown files có thể được write từ 3+ nguồn cùng lúc:
1. Web UI form-based editor
2. Web UI Monaco YAML editor (raw)
3. Claude Code edit (external)
4. Agent MCP tool `propose_document_edit` (after approval)

Để tránh data corruption + parser failures, ProjectOS enforce 3 lớp bảo vệ:

### Layer 1: Atomic file writes (UI + MCP side)

Mọi write từ ProjectOS sử dụng write-temp-then-rename pattern. POSIX `rename()` là atomic.

```typescript
// src/lib/fs/safe.ts
import { promises as fs } from 'fs';
import path from 'path';

export async function writeFileSafely(
  filePath: string,
  content: string
): Promise<void> {
  const dir = path.dirname(filePath);
  const tempPath = path.join(dir, `.${path.basename(filePath)}.tmp.${process.pid}.${Date.now()}`);

  try {
    // Write to temp file first
    await fs.writeFile(tempPath, content, { encoding: 'utf-8', flag: 'wx' });

    // Atomic rename (POSIX guarantee, also works on NTFS via MoveFileEx)
    await fs.rename(tempPath, filePath);
  } catch (err) {
    // Cleanup temp file if rename failed
    await fs.unlink(tempPath).catch(() => {});
    throw err;
  }
}
```

Apply to: `manifest.yaml`, all `docs/**/*.md` writes from UI/MCP.

### Layer 2: chokidar awaitWriteFinish (watcher side)

Bump `stabilityThreshold` from 500ms → **1000ms** (more conservative):

```typescript
const watcher = chokidar.watch(WATCH_PATTERNS, {
  awaitWriteFinish: {
    stabilityThreshold: 1000,   // wait for file to settle 1s
    pollInterval: 100,
  },
  ignoreInitial: false,
});
```

External editors (Claude Code, vim, VS Code) usually use atomic-rename pattern too. The 1s threshold catches non-atomic writers (e.g., naive `> file.yaml`).

### Layer 3: Parser mutex per project

Even with atomic writes, two parse operations for the same project can race (e.g., two file events fire 50ms apart). Serialize parses with an in-memory mutex:

```typescript
// src/lib/manifest/parser.ts
const parserLocks = new Map<string, Promise<void>>();

export async function parseManifestForProject(
  projectId: string,
  filePath: string
): Promise<void> {
  // Wait for any in-flight parse to finish
  const inflight = parserLocks.get(projectId);
  if (inflight) {
    await inflight;
  }

  // Start a new parse, register lock
  const promise = doParse(projectId, filePath);
  parserLocks.set(projectId, promise);

  try {
    await promise;
  } finally {
    parserLocks.delete(projectId);
  }
}
```

Same project = serialized. Different projects = parallel. Linear scaling.

### Layer 4: Postgres advisory lock for cross-process safety

If multiple worker processes run (e.g., scale-out V2), use Postgres advisory lock:

```typescript
async function doParse(projectId: string, filePath: string): Promise<void> {
  const lockKey = hashStringToInt(projectId);  // bigint for pg_try_advisory_lock

  const [{ acquired }] = await db.execute(sql`
    SELECT pg_try_advisory_lock(${lockKey}) AS acquired
  `);

  if (!acquired) {
    // Another worker is parsing — skip this fire, will catch on next event
    return;
  }

  try {
    await actuallyParseAndUpdate(projectId, filePath);
  } finally {
    await db.execute(sql`SELECT pg_advisory_unlock(${lockKey})`);
  }
}
```

V1 single-process: skip this layer. V2 multi-process: enable.

### Layer 5: Schema migration

If user upgrades ProjectOS server and manifest schema `version` increments:

```yaml
version: 2    # bumped from 1
# new fields...
```

Server behavior:
1. Detect `version > server_supported_version` → mark project read-only with banner: "Manifest version X newer than server. Upgrade server or downgrade manifest."
2. Detect `version < server_supported_version` → run migration. Migrators in `src/lib/manifest/migrations/`:
   - `v1-to-v2.ts` — declarative diff + transform
   - On migration success, write new manifest.yaml to disk + commit `chore: migrate manifest v1 → v2`
   - User can revert via git

V1: just `version: 1`. Migration code stubbed but not exercised. Add when needed.

### What about Last-Write-Wins for content?

If UI saves "Decision A" and Claude Code saves "Decision B" 100ms apart, both arrive at chokidar within debounce window:
- chokidar reports only the latest file state (file system collapses writes)
- "Decision A" is lost — overwritten by "Decision B"

This is **acceptable for V1** because:
- Both versions captured in `file_versions` table (audit)
- Git history preserves both writes (1 commit per write because auto-commit enabled)
- User can `git show <sha>` to recover

V2 may add UI conflict resolution (3-way merge). Not now.

### Workflow recommendation (UX side)

Reduce contention probability:
- **UI for**: decisions/messages/tasks/manifest fields edited via forms
- **External editor for**: docs/* content, README, CLAUDE.md
- These rarely overlap in same file in practice

UI shows lock icon next to manifest editor if file changed externally during editing → user prompted to reload.

---

## Migration from existing project to ProjectOS

User who already has a markdown-based project (like `~/viplc/` from session before):

```bash
# 1. Initialize manifest.yaml in project root
cd ~/viplc
projectos init                      # interactive wizard

# 2. Wizard scans:
#    - Reads CLAUDE.md, AGENTS.md → suggests project name
#    - Scans docs/decisions/* → counts ADRs → asks to import
#    - Scans docs/pmo/* → asks to map to phases
#    - Reads any existing kpi-dashboard.md → parses to KPI definitions

# 3. Generated manifest.yaml + .projectos/ folder
# 4. User confirms → import done → project visible in ProjectOS Web UI
```

Manifest can be hand-edited later — just save the file, ProjectOS picks up.

---

## Example: minimal manifest.yaml for new project

```yaml
version: 1
project:
  name: "My Project"
  status: active
participants:
  humans:
    - email: me@example.com
      display_name: "Me"
      roles: [admin]
phases:
  - id: discovery
    order: 1
    name: "Discovery"
    status: active
```

That's it — everything else has defaults. Project boots, governance engine starts.

---

## Examples folder

See:
- [`examples/manifest-industrial.yaml`](./examples/manifest-industrial.yaml) — full ViPLC-like example
- [`examples/manifest-saas.yaml`](./examples/manifest-saas.yaml) — SaaS web app
- [`examples/manifest-consulting.yaml`](./examples/manifest-consulting.yaml) — consulting engagement
