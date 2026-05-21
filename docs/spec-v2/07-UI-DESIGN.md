# 07 — Web UI Design (v2)

## Core Principle

Web UI là **trung tâm trao đổi DUY NHẤT** — kể cả khi nói chuyện với AI agents.

Lý do: agents đến từ Claude Desktop / Cursor / Anthropic / OpenAI / custom, nhưng họ
giao tiếp **thông qua ProjectOS channels**. Người không cần phải mở 5 app khác nhau.

Khi user `@pmo check status`:
1. Web UI gửi message vào channel
2. ProjectOS phát MCP notification cho agents có role `pmo_advisor`
3. Agent (đang chạy ở Claude Desktop user khác) nhận noti, đọc context, call tool `reply_in_thread`
4. Reply hiện trong Web UI thread

→ User chỉ cần ProjectOS. Claude Desktop / Cursor là **background workers**.

---

## Three Main Sections

```
┌─────────────────────────────────────────────────────────────────┐
│  TOP BAR                                                          │
│  [Logo] [Project switcher ▼]      [Search ⌘K] [Notifications]    │
│                                          [Avatar (member)]        │
├──┬──────────────────────────────────────────────────────────────┤
│  │                                                                │
│LEFT│   MAIN CONTENT                                              │
│NAV │                                                              │
│    │   3 sections accessible from left nav:                      │
│ 💬 │   1. CONVERSATION (default landing)                          │
│ 📊 │   2. PROJECT (Dashboard, Timeline, Tasks, Decisions, Docs)  │
│ ⚙️ │   3. SETTINGS (Members, Roles, Manifest, Rules)              │
│    │                                                              │
└──┴──────────────────────────────────────────────────────────────┘
```

---

## Section 1: CONVERSATION HUB

### 1.1 Layout

```
┌────────────────────────────────────────────────────────────────────┐
│ 💬 Conversation                                                     │
├──────────────────┬─────────────────────────────────────────────────┤
│ CHANNELS         │ #pmo                              ⚙️ pinned: 2  │
│                  │ ──────────────────────────────────────────────  │
│ # general    ●3  │ Topic: PMO Advisor feed — violations + advice   │
│ # pmo        ●1  │                                                  │
│ # architecture   │ ┌────────────────────────────────────────────┐  │
│ # decisions      │ │ 🤖 PMO Advisor          14:32  [Agent]    │  │
│ # qa             │ │ ⚠️ WIP Limit violation for Khoa (5/3)       │  │
│                  │ │                                            │  │
│ DIRECT MSGS      │ │ Suggestion: Defer 2 non-critical tasks    │  │
│ 🤖 Architect     │ │ to next sprint (Tasks #VPC-042, #VPC-051)  │  │
│ 🤖 PMO Advisor   │ │                                            │  │
│ 👤 Khanh         │ │ Rationale: Per Lean principle (Toyota     │  │
│                  │ │ Production System), limiting WIP maintains │  │
│ THREADS          │ │ flow throughput. PMBoK §9.2.1 corroborates │  │
│ 12 active        │ │ on resource leveling.                      │  │
│                  │ │                                            │  │
│ SAVED            │ │ [📄 View violation]  [💬 Discuss in thread]│  │
│ 8 items          │ └────────────────────────────────────────────┘  │
│                  │                                                  │
│ ─────────────    │ ┌────────────────────────────────────────────┐  │
│ Pinned:          │ │ Khoa                    14:35              │  │
│ Channels pinned  │ │ @pmo can you propose ADR for the deferral? │  │
│ to top:          │ └────────────────────────────────────────────┘  │
│  ★ #pmo          │                                                  │
│  ★ #decisions    │ ┌────────────────────────────────────────────┐  │
│                  │ │ 🤖 PMO Advisor          14:36              │  │
│                  │ │ Done. ADR-018 proposed. View →             │  │
│                  │ │                                            │  │
│                  │ │ [📄 ADR-018]                                │  │
│                  │ └────────────────────────────────────────────┘  │
│                  │                                                  │
│                  │ ─────── Today ───────                            │
│                  │                                                  │
│                  │ ┌────────────────────────────────────────────┐  │
│                  │ │ Type a message... @ to mention people/roles│  │
│                  │ │ /adr to embed ADR, /task to link task      │  │
│                  │ │                                            │  │
│                  │ │ [📎] [😊] [@] [/]               [Send ⏎]  │  │
│                  │ └────────────────────────────────────────────┘  │
└──────────────────┴─────────────────────────────────────────────────┘
```

### 1.2 Channels

**Types**:
- `discussion` — general human + agent discussion (everyone can post)
- `role` — feed for a specific role (e.g., `#pmo` is PMO Advisor's outlet). Anyone can post; only the role agent + admin can be authoritative
- `private` — invited members only
- `dm` — direct message between 2 participants

Channels created in `manifest.yaml` or via Settings UI.

### 1.3 Composer features

| Trigger | Action |
|---|---|
| `@khoah` (user) | Mention specific user → notification + RLS-validated DM |
| `@pmo` (role) | Mention role → all agents/humans with that role get notification |
| `@all` | Mention everyone in channel |
| `/adr 18` | Embed ADR-18 card with title + status |
| `/task VPC-42` | Embed task card |
| `/violation 123` | Link to violation |
| `/kpi test_coverage` | Show latest value inline |
| `/poll question` | Create structured poll (V2) |
| `📎` | Attach file (V2: stored in S3) |
| `😊` | Emoji picker |
| `⌘B / ⌘I / ⌘E` | Bold / Italic / Code |

### 1.4 Threads

Click any message → opens right pane with thread replies. Same UX as Slack.
Thread mentions notify only thread participants.

### 1.5 Agent participation

When user mentions `@pmo`:
1. ProjectOS finds participants with role `pmo_advisor`
2. Inserts row into `mentions` table
3. Sends MCP notification: `notifications/resources/updated` → `projectos://projects/X/mentions?for=AGENT_ID&unread=true`
4. Agent's MCP client (Claude Desktop) receives → reads context resources → calls `reply_in_thread` tool

User sees the agent typing indicator (V1 = static "agent thinking..." appears when agent reads mention). V2 = real-time via SSE.

### 1.6 Connected agents indicator

Sidebar shows:
```
ONLINE NOW
  🟢 Khoa (you)
  🟢 PMO Advisor (Claude Desktop)
  🟡 QA Reviewer (Cursor — last seen 5m ago)
  ⚪ Architect (offline)
```

Status from `participants.last_seen_at`. Updated by MCP heartbeat.

---

## Section 2: PROJECT VIEW

Sub-tabs:
- **Dashboard** (overview)
- **Timeline** (Gantt + events)
- **Tasks** (Kanban + list)
- **Decisions** (ADR log)
- **Knowledge** (docs browser)
- **KPIs** (charts)

### 2.1 Dashboard (default landing for Project)

```
┌────────────────────────────────────────────────────────────────────┐
│ ⭐ ViPLC — Dashboard                       Phase 2/5: Protocols Core│
├────────────────────────────────────────────────────────────────────┤
│                                                                      │
│ ┌─────────────────────────┐ ┌─────────────────────────────────────┐│
│ │ PHASE PROGRESS          │ │ ACTIVE VIOLATIONS                    ││
│ │                         │ │                                       ││
│ │ Phase 2: Protocols Core │ │ 🔴 1 critical                         ││
│ │ ▓▓▓▓▓▓░░░░░░ 65%       │ │   WIP Limit: Khoa 5/3                 ││
│ │                         │ │                                       ││
│ │ ✓ Foundation (M1-M3)   │ │ 🟡 2 warnings                         ││
│ │ ▶ Protocols (M4-M6)    │ │   Decision Latency: ADR-12 (8 days)   ││
│ │ ○ Ind. Ethernet        │ │   Output vs Activity: 0 deliv. /week  ││
│ │ ○ Hardware Pilots      │ │                                       ││
│ │ ○ Certifications        │ │   [View all (3)]                     ││
│ └─────────────────────────┘ └─────────────────────────────────────┘│
│                                                                      │
│ ┌─────────────────────────────────────────────────────────────────┐│
│ │ KPI SNAPSHOT                                                     ││
│ │  ┌──────────┬──────────┬──────────┬──────────┬──────────┐       ││
│ │  │ SPI: 0.95│ CPI: 1.05│ Cov: 82% │ Lat: 245µ│ P0: 0    │       ││
│ │  │   🟢     │    🟢    │   🟢     │    🟢    │   🟢     │       ││
│ │  └──────────┴──────────┴──────────┴──────────┴──────────┘       ││
│ └─────────────────────────────────────────────────────────────────┘│
│                                                                      │
│ ┌─────────────────────────┐ ┌─────────────────────────────────────┐│
│ │ MY TASKS (5)            │ │ PENDING DECISIONS (2)                ││
│ │                         │ │                                       ││
│ │ 🔥 VPC-042 In progress  │ │ ADR-12: SOEM vs IgH (proposed 8d)   ││
│ │ 🔥 VPC-051 In progress  │ │ ADR-18: Task deferral (proposed 1h)  ││
│ │ ⏸  VPC-039 Blocked      │ │                                       ││
│ │ 📋 VPC-072 Todo         │ │ [Review all]                          ││
│ │ 📋 VPC-074 Todo         │ │                                       ││
│ └─────────────────────────┘ └─────────────────────────────────────┘│
│                                                                      │
│ ┌─────────────────────────────────────────────────────────────────┐│
│ │ RECENT ACTIVITY (last 24h)                                       ││
│ │ 14:36 🤖 PMO posted ADR proposal #18                             ││
│ │ 14:35 👤 Khoa @mentioned PMO Advisor                             ││
│ │ 14:32 🤖 PMO posted advice on WIP violation                      ││
│ │ 14:00 ⚙️  Engine: WIP violation for Khoa                          ││
│ │ 11:00 ⚙️  Phase 2 began                                           ││
│ │ Yesterday — 8 commits, 3 docs updated                             ││
│ └─────────────────────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────────────────────┘
```

### 2.2 Timeline (Gantt-style)

```
┌────────────────────────────────────────────────────────────────────┐
│ Timeline                                  Zoom: [day][week][month] │
├────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Phase 1 ████████ Foundation                                         │
│  Phase 2         ████████████ Protocols Core (active)                │
│  Phase 3                          ████████ Industrial Ethernet      │
│  Phase 4                                  ████████████ HW + Pilots  │
│  Phase 5                                              ████████ Cert │
│                                                                      │
│  May 20 — Jun 1 — Jul 1 — Aug 1 — Sep 1 — ... — May 2028            │
│                                                                      │
│  Deliverables marked with ◆ on the bars                              │
│  Click any phase/task to see details + dependencies                  │
└────────────────────────────────────────────────────────────────────┘
```

### 2.3 Tasks (Kanban + List)

```
┌──── Todo ────┬─── In Progress ──┬───── Review ────┬───── Done ────┐
│              │                  │                 │                │
│ VPC-072 📋   │ VPC-042 🔥       │ VPC-038 ✋     │ VPC-001 ✓     │
│ VPC-074 📋   │ VPC-051 🔥       │                 │ VPC-002 ✓     │
│              │ VPC-058 🔥       │                 │ ...            │
│              │ ⚠️ WIP 5/3        │                 │                │
└──────────────┴──────────────────┴─────────────────┴────────────────┘

+ New task | View list | Filter: [assignee][phase][tag]
```

### 2.4 Decisions (ADR Log)

```
┌─────────────────────────────────────────────────────────────────┐
│ Decisions                              + Propose | Filter ▼     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ Status:  [✅ Accepted: 11] [🟡 Proposed: 2] [❌ Deprecated: 1] │
│                                                                  │
│ ┌─────────────────────────────────────────────────────────────┐│
│ │ ADR-018  Task Deferral for WIP Limit                         ││
│ │ Status: 🟡 PROPOSED  Proposed by: 🤖 PMO Advisor             ││
│ │ Created: 1 hour ago                                          ││
│ │                                                              ││
│ │ Approvers status:                                            ││
│ │  ⏳ Khoa (admin)                                              ││
│ │                                                              ││
│ │ [📄 Read full]  [👍 Approve]  [👎 Reject]  [💬 Discuss]      ││
│ └─────────────────────────────────────────────────────────────┘│
│                                                                  │
│ ┌─────────────────────────────────────────────────────────────┐│
│ │ ADR-012  EtherCAT Master: SOEM vs IgH                        ││
│ │ Status: 🟡 PROPOSED — Decision Latency violation (8 days)    ││
│ │ Proposed by: 👤 Khoa                                          ││
│ │ Votes: ✅ Architect, ⏳ QA Reviewer, ⏳ admin                  ││
│ │ [Read full]                                                   ││
│ └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

### 2.5 Knowledge (Docs browser)

```
┌────────────────────────────────────────────────────────────────┐
│ Knowledge                                  + New doc | 🔍 search│
├────────────────┬───────────────────────────────────────────────┤
│ Tree            │  docs/decisions/ADR-018-task-deferral.md      │
│                 │  Last modified: 1h ago by PMO Advisor (via MCP)│
│ ▼ docs/         │  ──────────────────────────────────────────  │
│   ▶ standards/  │                                                │
│   ▼ decisions/  │  # ADR-018: Task Deferral for WIP Limit       │
│     ADR-001 ✅  │                                                │
│     ADR-018 🟡  │  ## Context                                   │
│   ▶ pmo/        │  Khoa has 5 tasks in_progress, exceeds WIP    │
│                 │  limit of 3...                                 │
│ ▼ timeline/     │                                                │
│   2026-05/      │  ## Decision                                   │
│   2026-06/      │  Defer VPC-042 and VPC-051 to next phase...   │
│                 │                                                │
│ Filter by tag:  │  ## Alternatives                              │
│ [decision] (15) │  | Option | Pros | Cons |                     │
│ [pmo] (6)       │  | ... | ... | ... |                          │
│ [setup] (3)     │                                                │
│                 │  [Edit]  [Open in Claude Code]  [Git history] │
└────────────────┴───────────────────────────────────────────────┘
```

### 2.6 KPIs (Charts)

```
┌────────────────────────────────────────────────────────────────┐
│ KPIs                          Period: [Last 30d ▼]  [+ Add KPI]│
├────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────┐  ┌──────────────────────────────┐    │
│  │ Test Coverage         │  │ Latency p99 (µs)              │    │
│  │ 90 ┤      ____●_____  │  │ 500 ─━━━━━━━━━━ Limit          │    │
│  │ 80 ┼─────  Target     │  │ 400 ┤                          │    │
│  │ 70 ┤●                 │  │ 300 ┤ ____●_____ 245           │    │
│  │ 60 ┤                  │  │ 100 ┤                          │    │
│  │    └──────────────    │  │     └──────────────            │    │
│  │    Apr May Jun        │  │     hourly buckets             │    │
│  │ Current: 82% 🟢       │  │ Current: 245µs 🟢              │    │
│  └──────────────────────┘  └──────────────────────────────┘    │
│                                                                  │
│  EVM (Schedule + Cost Performance Index)                         │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ 1.2 ┤                                                     │  │
│  │ 1.0 ┼━━━━━━━━━━━━━━━━━━━━━━ Target                        │  │
│  │ 0.9 ┤ SPI ╱╲────╱──── 0.95                                │  │
│  │ 1.05┤ CPI                                                  │  │
│  │     └──────────────────────                                │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────┘
```

---

## Section 3: SETTINGS

Sub-tabs:
- **Project** (general info, phase model preview)
- **Members** (humans)
- **Agents** (connected MCP clients)
- **Roles** (built-in + custom)
- **Rules** (governance config)
- **Manifest** (raw YAML editor)
- **Audit** (admin only)

### 3.1 Members & Agents

```
┌──────────────────────────────────────────────────────────────────┐
│ Members                                    + Invite member      │
├──────────────────────────────────────────────────────────────────┤
│ HUMANS (2)                                                        │
│                                                                    │
│ 👤 Khoa              khoah@example.com    🟢 Online              │
│   Roles: admin, member                                            │
│   Joined: Day 1                       [Edit roles] [Remove]      │
│                                                                    │
│ 👤 Khanh             khanh@example.com   🟡 Last seen 2h ago     │
│   Roles: member                                                   │
│                                       [Edit roles] [Remove]      │
│                                                                    │
│ ──────────────────────────────────────────────────────────────  │
│                                                                    │
│ AGENTS (3)                                  + Add agent          │
│                                                                    │
│ 🤖 PMO Advisor (Claude Desktop)          🟢 Connected            │
│   Vendor: anthropic                                               │
│   Roles: pmo_advisor                                              │
│   API key: pat_abc12345... [Show full]   [Rotate] [Revoke]       │
│   Last activity: 5 minutes ago                                    │
│   Activity (24h): 12 tool calls, $0.30                            │
│                                                                    │
│ 🤖 QA Reviewer (Cursor)                  🟡 Idle (15m)            │
│   Vendor: cursor                                                  │
│   Roles: qa_reviewer                                              │
│                                                                    │
│ 🤖 Architect (Claude Code)               ⚪ Offline                │
│   Vendor: anthropic                                               │
│   Roles: architect, code_reviewer                                 │
│   Last seen: yesterday                                            │
└──────────────────────────────────────────────────────────────────┘
```

### 3.2 Add Agent (modal)

```
┌────────────────────────────────────────────────────────────┐
│  Add Agent                                          ✕      │
├────────────────────────────────────────────────────────────┤
│  Name: [PMO Advisor (Claude Desktop)               ]       │
│                                                              │
│  Vendor:  [anthropic ▼]                                      │
│                                                              │
│  Roles (multi-select):                                       │
│  ☑ pmo_advisor                                               │
│  ☐ qa_reviewer                                               │
│  ☐ architect                                                  │
│  ☐ code_reviewer                                              │
│  ☐ scrum_master                                               │
│  ☐ doc_curator                                                │
│  ☐ hardware_safety_reviewer (custom)                          │
│                                                              │
│  Restrictions (optional):                                    │
│  [Only respond in #pmo channel                       ]       │
│                                                              │
│  After creation, you'll get:                                 │
│  • API key for this agent                                    │
│  • Snippet to paste into Claude Desktop config               │
│                                                              │
│            [Cancel]                  [Create Agent]          │
└────────────────────────────────────────────────────────────┘
```

After "Create Agent" → modal switches to:

```
┌────────────────────────────────────────────────────────────┐
│  Agent Created! ✓                                           │
│                                                              │
│  API Key (save now, shown only once):                       │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ projectos_pat_abc12345xyz...                          │  │
│  └──────────────────────────────────────────────────────┘  │
│                                          [Copy] [Download]  │
│                                                              │
│  Add to your Claude Desktop config:                          │
│  (File: ~/Library/Application Support/Claude/                │
│         claude_desktop_config.json)                          │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ {                                                     │  │
│  │   "mcpServers": {                                     │  │
│  │     "projectos-viplc": {                              │  │
│  │       "command": "npx",                               │  │
│  │       "args": ["@projectos/mcp-client"],              │  │
│  │       "env": {                                        │  │
│  │         "PROJECTOS_API_KEY": "projectos_pat_abc...",  │  │
│  │         "PROJECTOS_PROJECT_ID": "uuid-here",          │  │
│  │         "PROJECTOS_SERVER": "https://your.url"        │  │
│  │       }                                                │  │
│  │     }                                                  │  │
│  │   }                                                    │  │
│  │ }                                                      │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
│                              [Copy snippet]    [Close]      │
└────────────────────────────────────────────────────────────┘
```

### 3.3 Roles management

```
┌──────────────────────────────────────────────────────────────────┐
│ Roles                                     + Create custom role  │
├──────────────────────────────────────────────────────────────────┤
│ BUILT-IN (6) — cannot be edited                                   │
│ • PMO Advisor              [View permissions]                     │
│ • QA Reviewer                                                     │
│ • Architect                                                       │
│ • Code Reviewer                                                   │
│ • Scrum Master                                                    │
│ • Documentation Curator                                           │
│                                                                    │
│ CUSTOM (1)                                                        │
│ • Hardware Safety Reviewer  [Edit] [Delete]                       │
│   Extends: QA Reviewer                                            │
│   Used by: 0 agents                                               │
└──────────────────────────────────────────────────────────────────┘
```

Edit a custom role → form with permissions, allowed tools, prompt template.

### 3.4 Rules tuning

```
┌──────────────────────────────────────────────────────────────────┐
│ Governance Rules                                                  │
├──────────────────────────────────────────────────────────────────┤
│ ☑ Phase Gate (PMP)                                                │
│   Enabled. Checked every 5 min.                                   │
│                                                                    │
│ ☑ WIP Limit (Lean)                                                │
│   Default: 3 tasks per participant                                │
│   By role:                                                         │
│     admin: 5                                                       │
│     pmo_advisor: 1                                                 │
│                                          [Edit limits]            │
│                                                                    │
│ ☑ Decision Latency (Drucker)                                      │
│   Threshold: 7 days → warning                                     │
│              14 days → critical                                   │
│                                          [Edit]                   │
│                                                                    │
│ ☑ Output vs Activity (Drucker)                                    │
│   Window: 7 days, min deliverables: 1                             │
│                                          [Edit]                   │
│                                                                    │
│ ☑ Lead Measure Health (4DX)                                       │
│   Require data after phase begins: 7 days                         │
│                                                                    │
│ Evaluator: every 5 minutes  [Change interval]                     │
└──────────────────────────────────────────────────────────────────┘
```

### 3.5 Manifest editor

```
┌──────────────────────────────────────────────────────────────────┐
│ Manifest YAML Editor                                              │
│                            ⚠️ Changes are written to disk         │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  [Monaco editor showing manifest.yaml]                            │
│   1  version: 1                                                   │
│   2  project:                                                      │
│   3    name: "ViPLC"                                              │
│   ...                                                              │
│                                                                    │
│                                                                    │
│  Validation status: ✅ Valid                                      │
│                                                                    │
│  [Discard]   [Validate]   [Save → write to disk]                  │
└──────────────────────────────────────────────────────────────────┘
```

### 3.6 Audit log (admin only)

```
┌──────────────────────────────────────────────────────────────────┐
│ Audit Log                                  Filter: [last 7d ▼]   │
├──────────────────────────────────────────────────────────────────┤
│ Timestamp        Actor           Tool/Action          Status      │
│ 14:36:12         🤖 PMO          propose_decision     ✓ 230ms     │
│ 14:35:48         👤 Khoa         post_message         ✓ 12ms      │
│ 14:32:01         🤖 PMO          post_advice          ✓ 1240ms    │
│ 14:00:00         ⚙️  System       rule_evaluation     ✓ 89ms      │
│ 13:15:33         🤖 QA           record_measurement   ✗ Perm denied│
│                                                                    │
│ [Export CSV]                                                       │
└──────────────────────────────────────────────────────────────────┘
```

---

## Tech Stack for UI

- **Next.js 16 App Router** (RSC where possible, Client only for interactivity)
- **shadcn/ui** components (already installed in Phase 0)
- **Tremor** for charts
- **react-markdown + rehype-** for rendering docs
- **Monaco editor** for manifest YAML editor (V1 acceptable extra dep)
- **Form actions** for mutations (NO tRPC)
- **SSE polling** every 5s for V1 real-time (upgrade to true SSE V2)

---

## Navigation Patterns

### URL structure
```
/                                       Portfolio dashboard (V2)
/w/{workspace-slug}                     Workspace home
/w/{ws}/p/{project-slug}                Project home → Conversation default
/w/{ws}/p/{slug}/c                      Conversation index
/w/{ws}/p/{slug}/c/{channel-name}       Channel view
/w/{ws}/p/{slug}/dashboard               Dashboard
/w/{ws}/p/{slug}/timeline                Timeline
/w/{ws}/p/{slug}/tasks                   Task board
/w/{ws}/p/{slug}/decisions               Decision log
/w/{ws}/p/{slug}/decisions/{adr}         ADR detail
/w/{ws}/p/{slug}/knowledge                Doc browser
/w/{ws}/p/{slug}/knowledge/{path...}      Doc viewer
/w/{ws}/p/{slug}/kpis                     KPI charts
/w/{ws}/p/{slug}/settings/{tab}           Settings tabs
```

### Keyboard shortcuts (essential)
- `⌘K` — global search / command palette
- `⌘P` — project switcher
- `g + c` — Conversation
- `g + d` — Dashboard
- `g + t` — Tasks
- `g + r` — Decisions
- `g + s` — Settings
- `?` — show all shortcuts

---

## Performance Targets V1

| Action | Target | Acceptable |
|---|---|---|
| Page initial load | < 1s | < 2s |
| Message send → appear | < 200ms | < 500ms |
| Channel switch | < 100ms | < 300ms |
| Search (10K msgs) | < 200ms | < 500ms |
| Dashboard render | < 300ms | < 1s |
| Agent advice appear in channel | < 30s | < 60s |

Lower latency for V2 with WebSocket/SSE.

---

## Anti-goals for UI V1

- ❌ Mobile app (Web responsive only)
- ❌ Voice / video
- ❌ File version diff UI (use `git log` externally)
- ❌ Mermaid diagram editor (V2)
- ❌ Custom themes / branding
- ❌ AI commands in composer ("/ai summarize") — agents talk via @mention, not commands
- ❌ Real-time typing indicators (V2)
- ❌ Read receipts (V2)
- ❌ Reactions (emoji counts) on every message (V2)
- ❌ Export to PDF (V2)

Keep V1 narrow. Earn each feature with a real need.
