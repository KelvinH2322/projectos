# 06 — UI Design (7 Modules with detailed mockups)

## Design Language

- **Typography:** Inter (UI), JetBrains Mono (code), Lora (docs)
- **Colors:**
  - Primary: Indigo 600 (`#4f46e5`)
  - Accent: Emerald 500 (`#10b981`)
  - Background: Zinc 50 / Zinc 950 (light/dark)
  - Text: Zinc 900 / Zinc 100
- **Spacing:** 4px grid (Tailwind default)
- **Radius:** 8px default, 12px cards, 24px modals
- **Theme:** Auto light/dark, user can override

---

## Global Layout

```
┌──────────────────────────────────────────────────────────────────────┐
│ Top Bar: [Logo] [Workspace ▼] ... [⌘K Search] [🔔] [Avatar▼]        │
├────┬─────────────────────────────────────────────────────────────────┤
│ N  │ MAIN CONTENT AREA                                                │
│ A  │                                                                  │
│ V  │ (Module-specific, defined per section below)                     │
│    │                                                                  │
│ I  │                                                                  │
│ C  │                                                                  │
│ O  │                                                                  │
│ N  │                                                                  │
│ S  │                                                                  │
├────┴─────────────────────────────────────────────────────────────────┤
│ Status Bar: [Online] [Last sync: 2s ago] [3 agents online]          │
└──────────────────────────────────────────────────────────────────────┘
```

### Left Nav Icons

```
┌────┐
│ 📊 │ Dashboard (project hub)
│ 💬 │ Channels (chat)
│ 📁 │ Documents
│ ⚖️ │ Decisions
│ 🚀 │ Sprints
│ ⚠️ │ Risks
│ 📈 │ Analytics
│ 🤖 │ AI Council
│────│
│ 🏠 │ Portfolio (all projects)
│ ⚙️ │ Settings
└────┘
```

### Command Palette (⌘K)

```
┌─────────────────────────────────────────────────────────┐
│ 🔍 Search projects, channels, docs, decisions...        │
├─────────────────────────────────────────────────────────┤
│ Recent                                                   │
│   📄 ADR-012: EtherCAT Master Choice                    │
│   💬 #tech-architecture                                  │
│   📁 docs/sprints/S03-plan.md                           │
│                                                          │
│ Suggested actions                                        │
│   ⚡ Create new ADR                                      │
│   ⚡ Start sprint review                                 │
│   ⚡ Generate weekly report                              │
│                                                          │
│ Switch project                                           │
│   ⭐ ViPLC                                               │
│   📱 SmartFarm                                           │
│                                                          │
│ Navigate                                                 │
│   → Analytics                                            │
│   → Risk Register                                        │
└─────────────────────────────────────────────────────────┘
```

---

## Module 1: PROJECT HUB (Dashboard)

```
┌──────────────────────────────────────────────────────────────────────┐
│  ⭐ ViPLC                                          [⚙️ Settings]      │
├──────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ╭─────────────────────────────╮ ╭───────────────────────────────╮  │
│  │ 🎯 MASTER PLAN              │ │ 📊 KPI SNAPSHOT                │  │
│  │ "Make-in-VN Industrial PLC" │ │                                │  │
│  │                             │ │  SPI    0.95  🟢               │  │
│  │ Timeline: M3/24             │ │  CPI    1.05  🟢               │  │
│  │ Budget:   $5K/$372K (1.3%) │ │  Latency  180µs  🟢            │  │
│  │ Stage:    R1 Foundation     │ │  Coverage 82%   🟢             │  │
│  │                             │ │  Risk     1.8   🟡             │  │
│  │ [View full plan →]          │ │  Runway   12mo  🟢             │  │
│  ╰─────────────────────────────╯ ╰───────────────────────────────╯  │
│                                                                       │
│  ╭───────────────────────────────────────────────────────────────╮  │
│  │ 🚀 CURRENT SPRINT (S03)                          Day 8 of 14   │  │
│  │                                                                 │  │
│  │ Goal: "Implement EtherCAT Master with SOEM"                    │  │
│  │ ████████████░░░░░░ 65%  |  18/22 SP  |  4 stories left         │  │
│  │                                                                 │  │
│  │ [View Kanban] [Backlog] [Burndown chart]                       │  │
│  ╰───────────────────────────────────────────────────────────────╯  │
│                                                                       │
│  ╭─────────────────────────────╮ ╭───────────────────────────────╮  │
│  │ ⚠️ ACTIVE RISKS              │ │ ⚖️ PENDING DECISIONS           │  │
│  │ ▸ R002: CE Mark (Critical)  │ │ ▸ ADR-012: EtherCAT (waiting) │  │
│  │ ▸ R007: PCB defect          │ │ ▸ ADR-013: HMI Vue3 vs LVGL   │  │
│  │ ▸ R009: USD/VND volatility  │ │                                │  │
│  │ [View all (15)]             │ │ [View all (3)]                │  │
│  ╰─────────────────────────────╯ ╰───────────────────────────────╯  │
│                                                                       │
│  ╭───────────────────────────────────────────────────────────────╮  │
│  │ 📌 RECENT ACTIVITY (last 24h)                                  │  │
│  │ 14:32  🤖 CTO Agent approved ADR-012                           │  │
│  │ 13:15  ✅ Latency test passed: max 245µs                       │  │
│  │ 11:00  📅 Daily standup auto-generated                         │  │
│  │ 09:42  ✓  Risk R007 mitigated                                  │  │
│  │ Yesterday — 8 commits, 3 docs updated                          │  │
│  │ [View activity feed]                                           │  │
│  ╰───────────────────────────────────────────────────────────────╯  │
└──────────────────────────────────────────────────────────────────────┘
```

**Components used:** Card, Progress, Badge, Button
**Data sources:** projectsRouter.get, sprintsRouter.list, risksRouter.list, decisionsRouter.list

---

## Module 2: COMMUNICATION (Channels)

```
┌──────────────────────────────────────────────────────────────────────┐
│ 💬 Channels                                          + New channel    │
├────────────────┬─────────────────────────────────────────────────────┤
│ CHANNELS       │ #tech-architecture                  🔍 in channel   │
│                │ Topic: System design + RT discussions               │
│ # general      │                                                      │
│ # tech-arch ●3 │ ─────────── Yesterday, May 20 ────────────────      │
│ # market       │                                                      │
│ # finance      │ ┌──────────────────────────────────────────────┐    │
│ # certs        │ │ 🤖 CTO Agent              14:32       ⋮     │    │
│ # decisions    │ │ ADR-012 review complete.                     │    │
│                │ │ Recommendation: SOEM with PREEMPT_RT.        │    │
│ DIRECT MSGS    │ │                                              │    │
│ 🤖 CTO         │ │ Concerns:                                    │    │
│ 🤖 CPO         │ │ 1. SOEM single thread per master            │    │
│ 🤖 CQO         │ │ 2. Need jitter < 50µs validation            │    │
│ 🤖 CFO         │ │                                              │    │
│ 🤖 PMO         │ │ [📄 View ADR-012]  [👍 Approve]  [💬 Reply]  │    │
│                │ └──────────────────────────────────────────────┘    │
│ THREADS        │                                                      │
│ 42 active      │ ┌──────────────────────────────────────────────┐    │
│                │ │ You                       14:35       ⋮     │    │
│ SAVED          │ │ @CQO can you run latency test?              │    │
│ 18 items       │ └──────────────────────────────────────────────┘    │
│                │   └─ 1 reply ↳                                       │
│ ─────────────  │                                                      │
│ ▼ Pinned       │ ┌──────────────────────────────────────────────┐    │
│   ADR-001      │ │ 🤖 CQO Agent              14:36       ⋮     │    │
│   Sprint S03   │ │ Running cyclictest 1h... ETA 60 min         │    │
│                │ │ Progress: ▓▓▓░░░░ 45% (27min remaining)     │    │
│                │ │                                              │    │
│                │ │ Live: max=245µs, p99=180µs                  │    │
│                │ └──────────────────────────────────────────────┘    │
│                │                                                      │
│                │ ─────────── Today, May 21 ────────────────────      │
│                │                                                      │
│                │ ┌──────────────────────────────────────────────┐    │
│                │ │ ✅ CQO Agent: cyclictest 1h completed.       │    │
│                │ │    Max latency: 245µs (PASS, target <500µs)  │    │
│                │ │    [📊 View report]                          │    │
│                │ └──────────────────────────────────────────────┘    │
│                │                                                      │
│                │ ┌──────────────────────────────────────────────┐    │
│                │ │ Type a message... use @ to mention agent     │    │
│                │ │                                              │    │
│                │ │ [📎] [😊] [@] [/]                  [Send]   │    │
│                │ └──────────────────────────────────────────────┘    │
└────────────────┴─────────────────────────────────────────────────────┘
```

### Message Composer Features

- `@cto`, `@cpo`, `@cqo`, `@cfo`, `@pmo` — mention agent (auto-completes)
- `@user-name` — mention user
- `/adr` — embed/link an ADR
- `/story VPC-` — link a story
- `/risk R` — link a risk
- `/sprint` — embed current sprint progress
- `/poll` — create structured poll
- `📎` — file attachment
- `😊` — emoji picker
- Slash commands palette `/`

### Thread View (right pane)

```
┌─────────────────────────────────────────────┐
│ Thread: "Can you run latency test?"   ✕     │
├─────────────────────────────────────────────┤
│ ┌────────────────────────────────────────┐  │
│ │ You — 14:35                            │  │
│ │ @CQO can you run latency test?         │  │
│ └────────────────────────────────────────┘  │
│                                              │
│ Replies (3)                                  │
│                                              │
│ ┌────────────────────────────────────────┐  │
│ │ 🤖 CQO — 14:36                         │  │
│ │ Running cyclictest 1h...               │  │
│ └────────────────────────────────────────┘  │
│ ┌────────────────────────────────────────┐  │
│ │ 🤖 CTO — 14:40                         │  │
│ │ While we wait — should we also test    │  │
│ │ with stress-ng load?                   │  │
│ └────────────────────────────────────────┘  │
│ ┌────────────────────────────────────────┐  │
│ │ You — 14:42                            │  │
│ │ Good idea, do it after baseline        │  │
│ └────────────────────────────────────────┘  │
│                                              │
│ ┌────────────────────────────────────────┐  │
│ │ Reply in thread...                     │  │
│ └────────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

---

## Module 3: DOCUMENT CENTER

```
┌──────────────────────────────────────────────────────────────────────┐
│ 📁 Documents                            + New doc | 🔍 Search docs    │
├────────────────────┬─────────────────────────────────────────────────┤
│ TREE               │ docs/decisions/ADR-012-ethercat.md               │
│ ▼ 📁 ViPLC         │ ┌──────────────────────────────────────────────┐│
│   📄 CLAUDE.md ⭐  │ │ # ADR-012: EtherCAT Master Choice            ││
│   📄 MASTER_PLAN ⭐│ │                                              ││
│   ▼ 📁 decisions   │ │ **Status:** 🟡 PROPOSED                      ││
│     📄 ADR-001 ✅  │ │ **Date:** Day 47                             ││
│     📄 ADR-002 ✅  │ │                                              ││
│     📄 ADR-012 🟡  │ │ ## Decision                                  ││
│     ...           │ │ Use SOEM with PREEMPT_RT for EtherCAT...    ││
│   ▼ 📁 pmo        │ │                                              ││
│     📄 risk-reg 🔴 │ │ ## Alternatives                              ││
│     📄 gantt     │ │ | Option | Pros | Cons |                      ││
│     📄 kpi-dash 📊 │ │ |--------|------|------|                      ││
│   ▼ 📁 sprints    │ │ | SOEM   | ...  | ...  |                      ││
│     📄 S01 ✅     │ │ | IgH    | ...  | ...  |                      ││
│     📄 S02 ✅     │ │                                              ││
│     📄 S03 🟢     │ └──────────────────────────────────────────────┘│
│                    │                                                  │
│ ─────────────────  │ 📊 Cross-references                             │
│ RECENT EDITS       │ ┌───────────────────────────────────────────┐  │
│ • 5 min ago        │ │ Cited by:                                  │  │
│   ADR-012 (CTO)   │ │ • S03-plan.md (sprint goal)                │  │
│ • 2 hr ago         │ │ • R006 (risk)                              │  │
│   S03-plan (you)   │ │ • 3 chat messages in #tech-architecture    │  │
│                    │ │                                            │  │
│ TAGS               │ │ Mentioned in:                              │  │
│ #architecture (12) │ │ • Council Session #5 (Sprint Planning)    │  │
│ #risk (8)          │ └───────────────────────────────────────────┘  │
│ #decision (15)     │                                                  │
│ #sprint (6)        │ 📜 Git History                                  │
│                    │ ┌───────────────────────────────────────────┐  │
│                    │ │ • 5min ago — CTO Agent: "Initial draft"   │  │
│                    │ │ • 1d ago — You: "Add alternatives"        │  │
│                    │ │ • 2d ago — You: "Create stub"             │  │
│                    │ └───────────────────────────────────────────┘  │
│                    │                                                  │
│                    │ Actions: [Edit] [Approve] [Share link]          │
└────────────────────┴─────────────────────────────────────────────────┘
```

### Document Viewer Features

- **Live preview** of markdown with mermaid, math (KaTeX), code highlight
- **Auto-link** of `[[ADR-001]]` wiki-style references
- **Tag system** in frontmatter, clickable
- **Backlinks panel** — what references this doc?
- **Git blame view** for any line
- **Edit in CommandDeck** OR **Open in Claude Code** button
- **Side-by-side diff** for reviewing changes

---

## Module 4: DECISION LOG

```
┌──────────────────────────────────────────────────────────────────────┐
│ ⚖️ Decision Log                                  + New ADR | Filter ▼ │
├──────────────────────────────────────────────────────────────────────┤
│ Status:  [✅ Accepted: 11] [🟡 Proposed: 2] [❌ Deprecated: 1]        │
│ Filter:  [All ▼] [#architecture ▼] [Last 30 days ▼]                  │
│                                                                       │
│ ┌───────────────────────────────────────────────────────────────┐   │
│ │ 🟡 PROPOSED                                       Day 47       │   │
│ │ ADR-012  EtherCAT Master Implementation Choice                 │   │
│ │ Owner: CTO Agent     Deciders: CTO + CFO + Founder            │   │
│ │                                                                │   │
│ │ Decision: Use SOEM (Simple Open EtherCAT Master)               │   │
│ │                                                                │   │
│ │ Approvers:                                                     │   │
│ │ ✅ CTO Agent                                                   │   │
│ │ ✅ CFO Agent  (comment: "Budget-friendly, MIT license OK")    │   │
│ │ ⏳ Founder                                                     │   │
│ │                                                                │   │
│ │ [📄 View full ADR] [👍 Approve] [❌ Reject] [💬 Discuss]      │   │
│ └───────────────────────────────────────────────────────────────┘   │
│                                                                       │
│ ┌───────────────────────────────────────────────────────────────┐   │
│ │ ✅ ACCEPTED                                      Day 1         │   │
│ │ ADR-001  OS Choice: Debian + PREEMPT_RT                        │   │
│ │ Validation: ✅ Cyclictest passed (245µs max, target <500µs)    │   │
│ │ [View ADR]                                                     │   │
│ └───────────────────────────────────────────────────────────────┘   │
│                                                                       │
│ View modes: [Card] [Table] [Timeline] [Matrix]                       │
│                                                                       │
│ ┌─────────── DECISION MATRIX VIEW ────────────────────────────────┐ │
│ │ ADR  │ Cost  │ Time  │ Risk  │ Validation │ Status            │ │
│ │ 001  │ -     │ Day 1 │ Low   │ ✅ Passed  │ ✅ Accepted       │ │
│ │ 002  │ -     │ Day 14│ Med   │ ✅ Passed  │ ✅ Accepted       │ │
│ │ 012  │ $0    │ Day 47│ Med   │ ⏳ Pending │ 🟡 Proposed       │ │
│ │ 013  │ $0    │ Day 50│ Low   │ -          │ 🟡 Proposed       │ │
│ └────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

### Decision Detail Modal

```
┌─────────────────────────────────────────────────────────────┐
│ ADR-012: EtherCAT Master Implementation Choice          ✕   │
├─────────────────────────────────────────────────────────────┤
│ Status: 🟡 PROPOSED                                          │
│ Owner: CTO Agent | Date: Day 47 | File: docs/decisions/.. │
│                                                              │
│ ## Context                                                   │
│ ViPLC needs EtherCAT Master for industrial protocols.       │
│ Multiple FOSS options available, need to choose.            │
│                                                              │
│ ## Decision                                                  │
│ Use **SOEM** (Simple Open EtherCAT Master) with PREEMPT_RT  │
│                                                              │
│ ## Alternatives Considered                                  │
│ ┌─────────┬──────────────────┬──────────────┬────────────┐ │
│ │ Option  │ Pros             │ Cons         │ Rejected?  │ │
│ ├─────────┼──────────────────┼──────────────┼────────────┤ │
│ │ SOEM ✓  │ Simple, GPL OK   │ Single thread│ -          │ │
│ │ IgH     │ Best perf        │ Kernel mod   │ Complexity │ │
│ │ Acontis │ Commercial sup.  │ $$$$         │ Cost       │ │
│ └─────────┴──────────────────┴──────────────┴────────────┘ │
│                                                              │
│ ## Consequences                                              │
│ ➕ Free, MIT-compatible                                     │
│ ➕ Embedded-friendly                                        │
│ ➖ Single-thread limits scale to ~50 slaves                 │
│ ⚠️ Need careful jitter validation                           │
│                                                              │
│ ## Validation Criteria                                       │
│ - [ ] Jitter < 50µs over 24h test                           │
│ - [ ] Stable with 10 slaves connected                       │
│ - [ ] No memory leaks (Valgrind 7d)                         │
│                                                              │
│ ─── Approvals ──────────────────────────────────────────    │
│ ✅ CTO Agent      ✅ CFO Agent      ⏳ Founder              │
│                                                              │
│ [👍 Approve] [❌ Reject + Reason] [💬 Open thread]          │
└─────────────────────────────────────────────────────────────┘
```

---

## Module 5: AI EXECUTIVE COUNCIL

```
┌──────────────────────────────────────────────────────────────────────┐
│ 🤖 AI Executive Council                                              │
├──────────────────────────────────────────────────────────────────────┤
│                                                                       │
│ ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐│
│ │🤖 CTO    │  │🤖 CPO    │  │🤖 CQO    │  │🤖 CFO    │  │🤖 PMO    ││
│ │Architect.│  │Product   │  │Quality   │  │Finance   │  │Process   ││
│ │          │  │          │  │          │  │          │  │          ││
│ │🟢 Online │  │🟢 Online │  │🟡 Working│  │🟢 Online │  │🟢 Online ││
│ │          │  │          │  │  on test │  │          │  │          ││
│ │23 tasks  │  │8 tasks   │  │4/5 gates │  │$5K spent │  │SPI 0.95  ││
│ │          │  │          │  │          │  │          │  │          ││
│ │$8 today  │  │$3 today  │  │$12 today │  │$1 today  │  │$5 today  ││
│ │          │  │          │  │          │  │          │  │          ││
│ │[Chat]    │  │[Chat]    │  │[Chat]    │  │[Chat]    │  │[Chat]    ││
│ └──────────┘  └──────────┘  └──────────┘  └──────────┘  └──────────┘│
│                                                                       │
│ Total today: $29 | This month: $187 (budget: $300)                   │
│                                                                       │
│ ─── Council Sessions ─────────────────────────────────────────       │
│                                                                       │
│ Trigger:                                                              │
│  [🚀 Sprint Planning] [🎯 Sprint Review] [⚠️ Risk Review]            │
│  [⚖️ ADR Review]      [📊 Quarterly Review] [⚡ Custom...]           │
│                                                                       │
│ Recent sessions:                                                      │
│ ┌────────────────────────────────────────────────────────────────┐  │
│ │ 🎤 Sprint Planning S04                  Yesterday 09:00 — 09:42││
│ │    Participants: CPO + PMO + CFO + CTO + Founder              ││
│ │    Outcome: 6 stories committed, 22 SP                         ││
│ │    Cost: $4.20 | Tokens: 28K                                   ││
│ │    [📜 View transcript] [📄 Generated plan]                    ││
│ └────────────────────────────────────────────────────────────────┘  │
│ ┌────────────────────────────────────────────────────────────────┐  │
│ │ 🎤 Risk Review                          3 days ago 14:00       ││
│ │    Outcome: R007 mitigated, R015 added (new CVE)              ││
│ │    [View transcript]                                           ││
│ └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### Council Session Live View

```
┌──────────────────────────────────────────────────────────────┐
│ 🎤 Sprint Review S03 — LIVE                          ⚡ Stop  │
├──────────────────────────────────────────────────────────────┤
│ Topic: Review sprint completion, sign-off quality gates       │
│ Started: 2 min ago | Participants: CTO, CQO, CFO, PMO         │
│                                                                │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 🤖 PMO Agent (orchestrator)               00:05          │ │
│ │ Calculating sprint metrics...                            │ │
│ │ • Committed: 22 SP  • Completed: 20 SP  • Velocity: 20   │ │
│ │ • SPI: 0.91 (slight delay, acceptable)                   │ │
│ │ • CPI: 1.02 (under budget)                               │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                                │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 🤖 CTO Agent                              00:15          │ │
│ │ Technical demo summary:                                  │ │
│ │ ✅ SOEM integration complete                             │ │
│ │ ✅ EtherCAT discovery works with 5 slaves                │ │
│ │ ⏳ Latency optimization deferred to S04 (-2 SP)          │ │
│ │                                                          │ │
│ │ Tech debt accumulated: minor (logger ring buffer)       │ │
│ │ Recommend: include in S04 if capacity allows            │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                                │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 🤖 CQO Agent                              00:32          │ │
│ │ Running quality gates...                                 │ │
│ │ ✅ Gate 1: Code Quality (clang-tidy clean)               │ │
│ │ ✅ Gate 2: RT Performance (max 245µs)                    │ │
│ │ ✅ Gate 3: Protocol Conformance (SOEM tests pass)        │ │
│ │ ✅ Gate 4: Integration Stability (24h soak OK)           │ │
│ │ ✅ Gate 5: Documentation (ADR-012, docs updated)         │ │
│ │                                                          │ │
│ │ VERDICT: ✅ APPROVED FOR SPRINT CLOSE                    │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                                │
│ ⏳ CFO Agent typing...                                        │
└──────────────────────────────────────────────────────────────┘
```

---

## Module 6: ANALYTICS & REPORTS

```
┌──────────────────────────────────────────────────────────────────────┐
│ 📈 Analytics                  Period: [Last 30 days ▼]  [📤 Export] │
├──────────────────────────────────────────────────────────────────────┤
│                                                                       │
│ ┌──────────────────────────┐ ┌──────────────────────────────────┐  │
│ │ VELOCITY (last 6 sprints) │ │ BURN RATE vs PLAN                 │  │
│ │                          │ │                                   │  │
│ │     25                   │ │   $40K                            │  │
│ │  S   ┤   ●               │ │        ┤                          │  │
│ │  P   ┤ ●   ●  ●          │ │   $30K ┤        ╱── Plan          │  │
│ │      ┤   ●                │ │        ┤    ╱╱─                  │  │
│ │  P   ┤ ●                  │ │   $20K ┤  ╱──                    │  │
│ │  o   ┤                    │ │        ┤╱─                       │  │
│ │  i   ┤                    │ │   $10K ┤━━━━━━━━ Actual          │  │
│ │  n   ┤                    │ │        └─────────────────        │  │
│ │  t   └───────────────     │ │         M1 M2 M3 M4 M5 M6        │  │
│ │       S1 S2 S3 S4 S5 S6   │ │                                   │  │
│ │                          │ │ Variance: $5K under, CPI: 1.05    │  │
│ └──────────────────────────┘ └──────────────────────────────────┘  │
│                                                                       │
│ ┌──────────────────────────────────────────────────────────────────┐│
│ │ LATENCY PERFORMANCE — 24h cyclictest (Sprint 3)                  ││
│ │                                                                   ││
│ │ 500µs ─━━━━━━━━━━━━━━━━━━━━━━━━━ FAIL line ──━━━━━━━━━━━━━━     ││
│ │ 400µs                                                             ││
│ │ 300µs                                                             ││
│ │ 245µs ━━━━━━━━━━━━━━━━━━━━━━━━━━ Max                              ││
│ │ 180µs ━━━━━━━━━━━━━━━━━━━━━━━━━━ p99.99                           ││
│ │ 100µs ━━━━━━━━━━━━━━━━━━━━━━━━━━ p99                              ││
│ │  50µs ━━━━━━━━━━━━━━━━━━━━━━━━━━ Avg                              ││
│ │       00:00      06:00      12:00      18:00      24:00          ││
│ │                                                                   ││
│ │ Status: ✅ PASS  |  Histogram: [download]                         ││
│ └──────────────────────────────────────────────────────────────────┘│
│                                                                       │
│ ┌──────────────────────────┐ ┌──────────────────────────────────┐  │
│ │ RISK HEATMAP             │ │ EVM TREND (6 sprints)            │  │
│ │           Impact          │ │   1.2 ┤                          │  │
│ │       L    M    H         │ │   1.0 ┼━━━━━━━━━━ Target         │  │
│ │   L   3    2    1         │ │       ┤  CPI╱──╲                │  │
│ │ P M   1    4    🔴2       │ │   0.8 ┤━╱      ╲╱─               │  │
│ │   H   0    1    1         │ │       ┤ SPI                       │  │
│ │                          │ │   0.6 └────────────────          │  │
│ │ Critical: 2 (must fix)   │ │       S1 S2 S3 S4 S5 S6           │  │
│ └──────────────────────────┘ └──────────────────────────────────┘  │
│                                                                       │
│ ─── Reports ──────────────────────────────────────────────────       │
│  [📰 Weekly Status]  [💰 Investor Update]  [🎯 Sprint Report]        │
│  [📊 Custom Report Builder]                                          │
└──────────────────────────────────────────────────────────────────────┘
```

### Custom Report Builder

```
┌─────────────────────────────────────────────────────────────┐
│ Report Builder                                        ✕     │
├─────────────────────────────────────────────────────────────┤
│ Template: [Investor Monthly Update ▼]                       │
│                                                              │
│ Period: [Last month ▼]                                       │
│                                                              │
│ Include sections:                                            │
│ ☑ Executive summary (auto-generated)                        │
│ ☑ KPI snapshot                                              │
│ ☑ Sprint completions                                        │
│ ☑ Critical decisions made                                   │
│ ☑ Top risks                                                 │
│ ☐ Detailed financial breakdown                              │
│ ☐ Customer pipeline                                         │
│ ☐ Team highlights                                           │
│                                                              │
│ Format: ⦿ PDF   ○ Markdown   ○ Web link                     │
│                                                              │
│ AI assistance:                                               │
│ ☑ Have CPO Agent write executive summary                    │
│ ☑ Have CFO Agent format financials                          │
│                                                              │
│ [Preview] [Generate]                                         │
└─────────────────────────────────────────────────────────────┘
```

---

## Module 7: PORTFOLIO (Multi-project)

```
┌──────────────────────────────────────────────────────────────────────┐
│ 🏠 Portfolio Dashboard                              + New Project    │
├──────────────────────────────────────────────────────────────────────┤
│ Total: 3 projects | Active: 2 | $475K budget | $80K spent           │
│                                                                       │
│ ┌─────────────────────────────────────────────────────────────────┐ │
│ │ ⭐ ViPLC                                          🟢 ON TRACK    │ │
│ │ Industrial PLC | Make-in-Vietnam                                │ │
│ │ Timeline: M3/24 | Budget: $5K/$372K | SPI 0.95 | CPI 1.05      │ │
│ │ Sprint S03 — Day 8/14 — 65% complete                            │ │
│ │ Critical risks: 0 | Open P0 bugs: 0                             │ │
│ │ Last activity: 5 min ago (CTO Agent)                            │ │
│ │ [Open Project →]                                                │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│ ┌─────────────────────────────────────────────────────────────────┐ │
│ │ 📱 SmartFarm                                      🟡 AT RISK     │ │
│ │ Agricultural IoT — Shrimp pond monitoring                       │ │
│ │ Timeline: M8/12 | Budget: $48K/$80K | SPI 0.82 | CPI 0.90      │ │
│ │ Sprint S15 — Day 12/14 — 40% complete (behind!)                 │ │
│ │ Critical risks: 1 (Sensor supplier delay)                       │ │
│ │ Open P0 bugs: 1 (Battery drain in cold)                         │ │
│ │ Last activity: 2 days ago ⚠️                                     │ │
│ │ [Open Project →]                                                │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│ ┌─────────────────────────────────────────────────────────────────┐ │
│ │ 🚗 EVCharger                                      ⚪ ARCHIVED    │ │
│ │ Closed Jan 2025 | Sold IP to partner | $23K returned            │ │
│ │ [View readonly →]                                               │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│ ─── Resource Utilization Across Projects ──────────────────         │
│                                                                       │
│ Founder hours/week:    ████████░░ 40h / 50h budgeted                │
│ AI agent token usage:  ███░░░░░░░ 2.3M tokens this month            │
│ Total cash burn:       ██████░░░░ $4,200/mo (target <$5K)           │
│ Critical decisions:    2 pending (1 ViPLC, 1 SmartFarm)             │
│                                                                       │
│ ─── Templates Available ────────────────────────────────────         │
│  [⚙️ Industrial Hardware]  [💻 SaaS Web App]  [📱 Mobile App]       │
│  [🔬 R&D Project]          [💼 Consulting]    [+ Create custom]     │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Mobile View (Progressive Enhancement)

When screen width < 768px, layouts collapse:

```
┌─────────────────┐
│ ⭐ ViPLC      ☰ │
├─────────────────┤
│                  │
│ KPI Cards        │
│ (stacked)        │
│                  │
│ Sprint S03       │
│ ▓▓▓▓▓░░░ 65%    │
│                  │
│ Recent activity  │
│ (vertical list)  │
│                  │
└─────────────────┘
   ↓ (hamburger)
┌─────────────────┐
│ Modules         │
│ 📊 Dashboard    │
│ 💬 Channels  ●3 │
│ 📁 Documents    │
│ ⚖️ Decisions    │
│ 🚀 Sprints      │
│ ⚠️ Risks        │
│ 📈 Analytics    │
│ 🤖 AI Council   │
│ ─────────────── │
│ 🏠 Portfolio    │
│ ⚙️ Settings     │
└─────────────────┘
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `⌘K` | Command palette |
| `⌘/` | Toggle sidebar |
| `⌘B` | Toggle right panel (thread/details) |
| `⌘N` | New (context-aware) |
| `⌘Enter` | Send message |
| `⌘E` | Edit message (focused) |
| `g + d` | Go to Dashboard |
| `g + c` | Go to Channels |
| `g + a` | Go to Analytics |
| `g + p` | Go to Portfolio |
| `?` | Show all shortcuts |

---

## Component Library Decisions

**shadcn/ui components used:**
- Button, Card, Dialog, DropdownMenu, Sheet (sidebars)
- Input, Textarea, Select, Combobox (forms)
- Tabs, Accordion (organization)
- Toast, Alert (feedback)
- Command (⌘K palette)
- Avatar, Badge (chrome)

**Custom components built:**
- ChannelList, MessageBubble, ThreadView
- DocumentTree, MarkdownViewer
- DecisionCard, ApprovalChip
- SprintBoard, StoryCard
- RiskMatrix, KPIGauge
- AgentChip, CouncilSessionView
- ProjectCard, PortfolioGrid

**Tremor components used:**
- AreaChart, BarChart, DonutChart
- KPI Card, Metric
- ProgressBar

**Recharts for custom:**
- Burndown chart
- Latency time series
- EVM trends
