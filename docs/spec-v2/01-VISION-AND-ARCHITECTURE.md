# 01 — Vision & Architecture

## The Mission

**ProjectOS = một hệ điều hành quản lý dự án nơi người và AI agents là đồng nghiệp ngang hàng, vận hành dưới các nguyên lý quản lý dự án đã được kiểm chứng.**

Không phải:
- Slack có AI bot ❌
- Notion có Claude plugin ❌
- Linear có copilot ❌

Là:
- **MCP host** cho hệ sinh thái agents → mỗi agent (Claude Desktop, Cursor, custom) connect và đóng một vai trò trong project
- **Engine vận hành** thi hành PMP + Lean + Effectiveness theory → can thiệp khi project lệch khỏi nguyên lý
- **Bộ định nghĩa role contract** → admin định nghĩa "PMO Advisor có quyền X, đọc Y, không được làm Z", agents đeo "thẻ" và làm việc

---

## The Problem Statement

### Hiện tại, một solo founder + Claude Code có:
- Markdown files ngày càng nhiều, mất kiểm soát
- Decision rải rác chat history, không tra cứu được
- KPI tự tính bằng grep, dễ sai
- Không biết khi nào vi phạm WIP limit, phase gate, decision latency
- Khi muốn nhờ thêm AI agent khác (Cursor cho code review, Claude Desktop cho strategy) → mỗi agent không thấy state project, phải copy-paste context

### Hiện tại, một team có agents thì:
- Mỗi agent vendor lock-in (Cursor đắt, không integrate Slack)
- Không có nguyên tắc — agent đề xuất nhưng không ai check theo PMP/Lean
- Chat human-human ở Slack, chat human-AI ở Claude Desktop → split brain
- Decision approval không có audit trail

### ProjectOS giải quyết bằng cách:
- **Centralize state** (file-first + DB index) → mọi agent đều thấy
- **Expose MCP tools** → agents action có audit trail
- **Engine vận hành** can thiệp khi lệch nguyên lý
- **Web UI** là conversation hub duy nhất cho cả human-human và human-agent

---

## 5-Layer Architecture

```
╔════════════════════════════════════════════════════════════════════════╗
║  LAYER 5 — PARTICIPANTS (humans + agents = ngang hàng)                  ║
║                                                                          ║
║  👤 Humans                  🤖 AI Agents (đến từ MCP clients NGOÀI)    ║
║  • Project Manager           • Claude Desktop                            ║
║  • Engineer                  • Cursor / Windsurf                         ║
║  • Stakeholder               • Claude Code (qua MCP)                    ║
║                              • n8n / Make / Zapier workflows             ║
║                              • Custom Python/TS scripts                  ║
║                              • ChatGPT (qua MCP bridge)                  ║
║       │                            │                                     ║
║       │ HTTPS (browser)            │ MCP (stdio | SSE | HTTP)            ║
╚═══════╪════════════════════════════╪═════════════════════════════════════╝
        ▼                            ▼
╔════════════════════════════════════════════════════════════════════════╗
║  LAYER 4 — ACCESS PORTS                                                 ║
║                                                                          ║
║  ┌────────────────────────────┐    ┌──────────────────────────────┐    ║
║  │  WEB UI (Next.js)           │    │  MCP SERVER                   │    ║
║  │                             │    │                                │    ║
║  │  1. Conversation Hub        │    │  • Resources (read-only)      │    ║
║  │     - Channels              │    │  • Tools (callable, audited)  │    ║
║  │     - Threads               │    │  • Prompts (role templates)   │    ║
║  │     - Mentions human + agent│    │                                │    ║
║  │                             │    │  Auth: API key | OAuth 2.1    │    ║
║  │  2. Project View            │    │  Transport: stdio | SSE | HTTP│    ║
║  │     - Dashboard KPI         │    │                                │    ║
║  │     - Timeline              │    │  Hỗ trợ subscribe events       │    ║
║  │     - Tasks board           │    │  (agent listen rule violations)│    ║
║  │     - Decisions log         │    │                                │    ║
║  │     - Knowledge base        │    │                                │    ║
║  │                             │    │                                │    ║
║  │  3. Settings                │    │                                │    ║
║  │     - Members + Roles       │    │                                │    ║
║  │     - Agent connections     │    │                                │    ║
║  │     - Manifest editor       │    │                                │    ║
║  │     - Rules tuning          │    │                                │    ║
║  │     - Permissions matrix    │    │                                │    ║
║  └────────────────────────────┘    └──────────────────────────────┘    ║
║              │                              │                            ║
╚══════════════╪══════════════════════════════╪════════════════════════════╝
               ▼                              ▼
╔════════════════════════════════════════════════════════════════════════╗
║  LAYER 3 — PROJECTOS CORE (engine vận hành)                             ║
║                                                                          ║
║  ┌─────────────────────────────────────────────────────────────────┐   ║
║  │  PARTICIPANT REGISTRY                                            │   ║
║  │  identity + role + permissions + api_key (cho agent participants)│   ║
║  └─────────────────────────────────────────────────────────────────┘   ║
║                                                                          ║
║  ┌─────────────────────────────────────────────────────────────────┐   ║
║  │  PROJECT STATE                                                   │   ║
║  │  Phases (PMP) • Tasks (WIP) • Decisions • KPIs                  │   ║
║  │  Channels • Messages • Documents • Events log                    │   ║
║  └─────────────────────────────────────────────────────────────────┘   ║
║                                                                          ║
║  ┌─────────────────────────────────────────────────────────────────┐   ║
║  │  GOVERNANCE ENGINE (5 luật vận hành — cốt lõi lý thuyết)        │   ║
║  │  ──────────────────────────────────────────────────────────────  │   ║
║  │  1. Phase Gate     (PMP)           — không qua phase nếu thiếu  │   ║
║  │  2. WIP Limit      (Lean)          — tối đa N task/người         │   ║
║  │  3. Decision Latency (Drucker)     — pending > 7d → escalate    │   ║
║  │  4. Output vs Activity (Drucker)   — ≥1 deliverable/tuần         │   ║
║  │  5. Lead Measure Health (4DX)      — track leading indicators    │   ║
║  │                                                                  │   ║
║  │  Engine evaluate every 5min → publish rule_violation events.     │   ║
║  │  Subscribed agents (PMO Advisor etc.) react.                     │   ║
║  └─────────────────────────────────────────────────────────────────┘   ║
║                                                                          ║
║  ┌─────────────────────────────────────────────────────────────────┐   ║
║  │  AUDIT + PERMISSION ENFORCER                                     │   ║
║  │  Mọi tool call qua MCP → check role có quyền → audit log         │   ║
║  └─────────────────────────────────────────────────────────────────┘   ║
║                                                                          ║
║  ┌─────────────────────────────────────────────────────────────────┐   ║
║  │  FILE WATCHER WORKER                                             │   ║
║  │  chokidar (out-of-Docker) → sync markdown ↔ DB index             │   ║
║  └─────────────────────────────────────────────────────────────────┘   ║
║                                                                          ║
╚════════════════════════════════════════════════════════════════════════╝
                                    │
                                    ▼
╔════════════════════════════════════════════════════════════════════════╗
║  LAYER 2 — STORAGE (DB là INDEX, không phải source of truth)            ║
║                                                                          ║
║  PostgreSQL 16 (10 tables):                                              ║
║  participants, projects, project_members, project_phases,                ║
║  tasks, decisions, channels, messages, events,                           ║
║  kpi_measurements, role_definitions                                      ║
║                                                                          ║
║  + NextAuth tables (users, accounts, sessions)                           ║
║  + RLS policies + dbForUser() helper                                     ║
╚════════════════════════════════════════════════════════════════════════╝
                                    │
                                    ▼
╔════════════════════════════════════════════════════════════════════════╗
║  LAYER 1 — FILES (source of truth)                                      ║
║                                                                          ║
║  ~/your-project/                                                         ║
║  ├── manifest.yaml          ← project config, phases, lead measures     ║
║  │                            allowed roles, rule thresholds            ║
║  ├── docs/                  ← knowledge base (markdown)                 ║
║  │   ├── decisions/         ← ADRs                                       ║
║  │   ├── pmo/                                                            ║
║  │   └── ...                                                             ║
║  ├── timeline/              ← markdown diary of events                   ║
║  └── .projectos/            ← machine-readable mirror (auto-gen)        ║
║      ├── audit.jsonl         (append-only, sync với events table)       ║
║      ├── state.json          (current phase, KPIs snapshot)              ║
║      └── participants.json   (active members + connected agents)         ║
╚════════════════════════════════════════════════════════════════════════╝
```

---

## Key Design Choices (and why)

### 1. Why MCP-native, not "built-in agents"?

| Property | Built-in agents (v1) | MCP-native (v2) |
|---|---|---|
| AI vendor | Locked to one | Any (Anthropic, OpenAI via bridge, local LLMs) |
| Token cost | App pays per request | User pays through their own subscription |
| Agent capabilities | Limited to what app builds | Full Claude Desktop power (artifacts, code, ...) |
| Build effort | Need orchestrator, streaming, cost mgmt | Just an MCP server (SDK exists) |
| User control | Black-box | User controls model, system prompts, history |
| Differentiation | "Yet another AI tool" | Unique — first MCP-native PM system |

**Verdict**: MCP-native gives us a moat. Built-in agents gives us another Slack clone.

### 2. Why file-first?

- Claude Code already reads/writes markdown — don't break that
- MCP agents can access markdown via standard `resources/read`
- Git gives free version control
- Markdown is human-readable forever, DB schemas drift
- DB serves as **fast index** (for KPI queries, RLS, event log) — not authority

### 3. Why Web UI cho cả conversation, không chỉ dashboard?

User trao đổi qua Web UI (cùng nhau + với agents). Reasons:
- Single source of truth cho conversation (audit-able)
- Humans không cần mở Claude Desktop để trao đổi
- Agents là participants — họ post messages qua MCP tool, message hiện ở UI
- Avoid split-brain ("strategy chat ở Claude Desktop, dev chat ở Slack, decisions ở Notion")

### 4. Why 5 rules engine cốt lõi?

Mỗi rule đại diện một lý thuyết kinh điển:
- **Phase Gate** = PMP (PMBoK)
- **WIP Limit** = Lean / Toyota Production System
- **Decision Latency** = Peter Drucker, "Effective Executive"
- **Output vs Activity** = Drucker, "Managing for Results"
- **Lead Measure Health** = "4 Disciplines of Execution" (4DX)

Project không tuân thủ 5 nguyên tắc này hầu như đều fail. Engine làm chúng **không thể bị quên**.

---

## Bottleneck của V1

Không phải code phức tạp. Bottleneck là **role contract design**.

Định nghĩa role tốt → agents biết phải làm gì, dùng tool nào, output format nào.
Định nghĩa role tệ → mỗi agent "phỏng đoán" → kết quả chất lượng kém.

Role contract = (system prompt template) + (whitelisted tools) + (allowed resources) + (output schema).

Đầu tư thiết kế 6 roles trong 1 tuần > đầu tư build infra trong 1 tháng.

---

## Success Criteria V1

Sau 3 tuần:
- [ ] Founder dùng ProjectOS quản lý ViPLC, không quay lại đọc markdown trực tiếp 1 tuần
- [ ] Claude Desktop của founder đã kết nối qua MCP, được assigned role PMO Advisor
- [ ] PMO Advisor đã đăng ≥3 advice từ rule violations, ≥1 thay đổi quyết định của founder
- [ ] Founder invite 1 người thử multi-user — họ login được, thấy đúng project
- [ ] 5 rules đều chạy, không crash
- [ ] Conversation Hub hoạt động: founder gõ "@pmo check status" → Claude Desktop reply → message hiện trong Web UI

→ Pass thì Vòng 2 (mở rộng roles + custom roles + n8n recipe). Fail thì reassess.

---

## Anti-goals V1

- Mobile app
- Real-time WebSocket (poll 5s là đủ cho V1)
- Per-doc encryption (TLS only is fine)
- Voice/video
- Custom branding / white-label
- Marketplace cho roles
- File version control beyond git
- Multi-tenant billing
- Compliance certifications (SOC 2 etc.)

---

## What changes from v1 → v2

| File trong v1 | Status trong v2 |
|---|---|
| 01-VISION.md | Replaced (in v1, vision quá rộng) |
| 02-ARCHITECTURE.md | Replaced (v1 có AI runtime trong app, sai) |
| 03-TECH-STACK.md | Mostly reusable (drop Anthropic SDK orchestrator) |
| 04-DATABASE-SCHEMA.md | Replaced (22 tables → 10 tables) |
| 05-API-DESIGN.md | Replaced (tRPC → MCP + RSC) |
| 06-UI-DESIGN.md | Replaced (7 modules → 3 sections) |
| 07-AI-INTEGRATION.md | **Replaced fundamentally** (no LLM in app) |
| 08-FILE-SYNC.md | Reusable (still chokidar-based) |
| 09-TEMPLATES-SPEC.md | Replaced (templates = manifest.yaml + role files) |
| 10-MULTI-PROJECT-MODEL.md | Reusable |
| 11-AUTH-SECURITY.md | Reusable + thêm MCP auth |
| 12-DEPLOYMENT.md | Reusable |
| 13-MIGRATION-TO-TAURI.md | Tạm gác (V4) |
| 14-ROADMAP.md | Replaced (3 tuần V1, không 24 tuần) |
| 15-FORK-GUIDE.md | Replaced |
