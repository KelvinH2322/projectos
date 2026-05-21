# 09 — Roadmap V2 (Realistic Estimate)

## Overview

```
Vòng 1A (Engine + MCP):    Tuần 1-3       — Foundation + 5 rules + MCP server
Vòng 1B (Web UI + Dogfood):Tuần 4-6       — Web UI + Conversation + first dogfood
Vòng 2 (Multi-project):    Tuần 7-10      — Multi-user, custom roles, password reset
Vòng 3 (Open Ecosystem):   Tuần 11-15     — OAuth, marketplace, n8n recipe
Vòng 4 (Polish & Launch):  Tuần 16-20     — Security audit, docs, public beta
```

**20 tuần (~5 tháng) để v1.0 public beta.** Solo founder + Claude Code.

> ⚠️ **Honest estimate**: trước đó roadmap ghi 16 tuần — đã re-baseline lên 20 tuần sau audit. Lý do:
> - Vòng 1 ban đầu (3 tuần) ép quá mọi thứ critical → realistic 5-6 tuần
> - Vòng 3 marketplace + OAuth phức tạp hơn ước tính
> - Launch + docs + bug fixing luôn slip
>
> Vẫn công bố public là **"~5 tháng"** không phải "16 tuần" để tránh broken promise.

---

## Vòng 1A — Engine + MCP Foundation (Tuần 1-3)

**Mission**: Schema mới, 5 rules engine hoạt động, MCP server accept connections, agent có thể read state + post advice. **Chưa có Web UI** (chỉ có scripts để test).

**Why split**: Vòng 1 cũ ép 3 tuần cho cả engine + UI + dogfood = không realistic cho solo founder. Split thành 1A (engine) + 1B (UI) để mỗi nửa shippable độc lập.

### Tuần 1 — Strip Phase 0 + New Schema

**Day 1-2: Cắt và refactor**
- [ ] Branch `vong-1A` từ commit Phase 0 hiện tại
- [ ] Drop tRPC: replace với RSC + server actions
- [ ] Drop 14 unused shadcn components
- [ ] Drop ~10 unused deps (rehype-katex, mermaid, tremor — keep recharts)
- [ ] Drop v1 schema tables (18 trong số 22)
- [ ] Update CLAUDE.md → reference docs/spec-v2/

**Day 3-4: New schema + migrations**
- [ ] Implement schema v2 (17 application tables — see 05-DATABASE-SCHEMA.md)
- [ ] Generate + apply Drizzle migration
- [ ] Enable RLS + write policies
- [ ] Implement `dbForUser` + `dbForAgent` helpers
- [ ] Integration test: queries without context → 0 rows

**Day 5-7: Manifest parser + File watcher**
- [ ] Zod schema for manifest.yaml (with `version: 1` validation)
- [ ] YAML parser + validator + **custom role permission allow-list enforcement**
- [ ] File watcher worker (chokidar, out-of-Docker, `stabilityThreshold: 1000ms`)

### Tuần 1 — Strip Phase 0 + New Schema

**Day 1-2: Cắt và refactor**
- [ ] Branch `vong-1` từ commit Phase 0 hiện tại
- [ ] Drop tRPC: replace với RSC + server actions
- [ ] Drop 14 unused shadcn components
- [ ] Drop ~10 unused deps (rehype-katex, mermaid, tremor — keep recharts)
- [ ] Drop v1 schema tables (18 trong số 22)
- [ ] Update CLAUDE.md → reference docs/spec-v2/

**Day 3-4: New schema + migrations**
- [ ] Implement schema v2 (17 application tables — see 05-DATABASE-SCHEMA.md)
- [ ] Generate + apply Drizzle migration
- [ ] Enable RLS + write policies
- [ ] Implement `dbForUser` + `dbForAgent` helpers
- [ ] Integration test: queries without context → 0 rows

**Day 5-7: Manifest parser + File watcher**
- [ ] Zod schema for manifest.yaml
- [ ] YAML parser + validator
- [ ] File watcher worker (chokidar, out-of-Docker)
- [ ] Mirror manifest.yaml → DB (projects + project_phases + roles + KPIs)
- [ ] **Concurrent edit safety**: atomic writes + parser mutex per project
- [ ] **Custom role permission allow-list** enforced by validator + unit tests
- [ ] Acceptance: edit manifest.yaml → see changes in DB within 2s; concurrent writes don't corrupt

### Tuần 2 — Governance Engine

**Day 8-9: 5 rules implementation**
- [ ] `rules/phase-gate.ts` + unit tests (>10 cases)
- [ ] `rules/wip-limit.ts` + tests
- [ ] `rules/decision-latency.ts` + tests
- [ ] `rules/output-vs-activity.ts` + tests
- [ ] `rules/lead-measure.ts` + tests (handle "no data" case separately from "off target")

**Day 10-11: Engine runner + governance plumbing**
- [ ] Engine runner with 5min interval + advisory lock
- [ ] Violation reconciler (new/existing/resolved)
- [ ] Acknowledgment / snooze flow
- [ ] Acceptance: 5 rules run on demo data, violations stored in DB

**Day 12-14: Notifications + Idempotency**
- [ ] Notification publisher với idempotency keys + sequence numbers
- [ ] Redis dedup cache (60s window)
- [ ] Replay buffer for reconnect
- [ ] **Primary agent per role** resolver (only primary notified on @mention)

### Tuần 3 — MCP Server + Auth

**Day 15-17: MCP Server (TypeScript)**
- [ ] Install `@modelcontextprotocol/sdk`
- [ ] Implement stdio transport
- [ ] Implement Streamable HTTP transport in Next.js API route
- [ ] Resources: project state, violations, tasks, decisions, channels, messages
- [ ] Tools (12 core): post_message, reply_in_thread, create_task, start_task, complete_task,
      propose_decision, vote_on_decision, record_measurement,
      acknowledge_violation, post_advice, request_phase_gate, propose_document_edit
- [ ] Audit log on every tool call

**Day 18-19: Auth + API keys**
- [ ] Keep NextAuth from Phase 0 (Credentials provider)
- [ ] Implement participant API keys (generate, hash, verify)
- [ ] MCP middleware: extract Bearer token → resolve participant
- [ ] Permission checks per role per tool (with hard-deny enforcement)
- [ ] Rate limiting

**Day 20-21: End-to-end test (no UI yet)**
- [ ] CLI script: connect to MCP, list resources, call tools
- [ ] Test with MCP Inspector
- [ ] Test with Claude Desktop (real human flow)
- [ ] Acceptance: Claude Desktop connects, assumes pmo_advisor role, calls post_advice successfully

### Vòng 1A Success Criteria

After Tuần 3 (Day 21):
- [ ] Schema deployed, RLS working, integration test passes
- [ ] 5 rules run every 5min, store violations
- [ ] MCP server: stdio + HTTP both work
- [ ] Claude Desktop config → connect → see resources → call tools
- [ ] Audit log records all tool calls
- [ ] Notification idempotency verified (no duplicate fires)

→ Vòng 1A shippable as **headless MVP**: ProjectOS engine + MCP works, but no Web UI yet.

---

## Vòng 1B — Web UI + First Dogfood (Tuần 4-6)

**Mission**: Founder dùng Web UI để quản lý ViPLC. Conversation Hub hoạt động. Agent (PMO Advisor qua Claude Desktop) post advice → hiện trong UI. Founder dogfood 1 tuần liên tục.

### Tuần 4 — Conversation Hub

**Day 22-24: Channels + Messages**
- [ ] Channel list sidebar
- [ ] Message view + composer
- [ ] @mention parsing (human + role) — only **primary** agent notified
- [ ] Threads
- [ ] SSE polling every 5s for new messages
- [ ] Mention notifications

**Day 25-26: Real-time touches**
- [ ] Online presence (last_seen from MCP heartbeat)
- [ ] Saved messages
- [ ] Search messages (Postgres FTS basic)

**Day 27-28: Pinned + Quick-actions**
- [ ] Pinned messages per channel
- [ ] `/adr X`, `/task X`, `/violation X` embeds in composer

### Tuần 5 — Project View

**Day 29-31: Dashboard + Tasks**
- [ ] Dashboard (KPI snapshot + active violations + recent activity)
- [ ] Tasks Kanban + List
- [ ] Task detail modal

**Day 32-33: Decisions + Knowledge**
- [ ] Decisions log + approval flow (humans only for `approve`)
- [ ] Knowledge (docs browser via file mirror)

**Day 34-35: Timeline + KPIs**
- [ ] Timeline view (simple Gantt with phases + deliverable markers)
- [ ] KPI charts (Recharts: line/bar/gauge per kpi_type)

### Tuần 6 — Settings + Dogfood

**Day 36-37: Settings UI**
- [ ] Members tab
- [ ] Agents tab (with API key generation flow + primary role designation)
- [ ] Manifest editor (Monaco)
- [ ] Rules tuning UI

**Day 38-40: Migrate ViPLC + Connect Claude Desktop**
- [ ] **Migrate ViPLC**: create manifest.yaml, import existing docs/decisions, docs/pmo
- [ ] **Connect Claude Desktop**: paste config, assume PMO Advisor role
- [ ] Verify primary-agent designation works (no duplicate replies)
- [ ] Initial dogfood: 1 working day

**Day 41-42: Real dogfood + fixes**
- [ ] Dogfood ≥3 days liên tục
- [ ] Track friction log
- [ ] Fix P0/P1 bugs found

### Vòng 1B Success Criteria (= V1 MVP done)

After Tuần 6 (Day 42):

✅ **Pass conditions** (must hit all):
1. Founder dùng ProjectOS quản lý ViPLC ≥3 ngày liên tục, không đọc markdown trực tiếp.
2. Claude Desktop kết nối, primary của role pmo_advisor, posts ≥3 advice.
3. ≥1 rule violation đã trigger → advice → human decision → resolved.
4. ≥1 decision proposed by agent, approved by human (in UI).
5. RLS test pass (queries without context return 0 rows).
6. 5 rules đều run, không crash, latency total < 30s per cycle.
7. Notification idempotency verified (test fire same event 10× → 1 reply).

❌ **Fail conditions** (any one = re-think):
1. Founder thấy phiền hơn dùng markdown thuần.
2. Agent advice không hữu ích / hallucinated.
3. UI quá chậm (>3s page load).
4. RLS bypassed accidentally.
5. Duplicate agent replies vẫn xảy ra dù primary designation đã có.

---

## Vòng 2 — Multi-project + Custom Roles (Tuần 7-10)

**Mission**: Founder quản lý ≥2 projects song song. Có thể tạo custom role trong manifest.yaml. Invite 1 người khác (vợ/đồng nghiệp) → multi-user thực sự.

### Tuần 7 — Multi-project plumbing

- [ ] Project switcher in top bar (⌘P)
- [ ] Portfolio view (cross-project dashboard)
- [ ] Cross-project search (FTS in Postgres)
- [ ] Resource utilization across projects (founder time, agent cost — V2 stub)
- [ ] Workspace management UI

### Tuần 8 — Custom roles

- [ ] Custom role definition in manifest.yaml (already specified)
- [ ] Custom role editor in Settings (form-based)
- [ ] Permission allow-list validator with 5+ unit tests
- [ ] MCP `prompts/list` returns custom roles
- [ ] Example: define `hardware_safety_reviewer` for ViPLC
- [ ] Permission inheritance (`extends: qa_reviewer`)

### Tuần 9 — Real multi-user

- [ ] Password reset flow (email magic link)
- [ ] Invite member by email
- [ ] Multi-user RLS hardening + audit
- [ ] Real-time message updates (SSE proper, not polling)
- [ ] Online presence indicator

### Tuần 10 — Polish + dogfood with 2 users

- [ ] Onboarding flow for new users (create first project)
- [ ] Documentation site setup (Docusaurus skeleton)
- [ ] Video tutorial: "Setup ProjectOS in 10 min"
- [ ] Bug fixes from V1 dogfood feedback
- [ ] Dogfood with 2 users (founder + 1 invitee)

### Vòng 2 Success

- 2 projects active simultaneously
- 1 invited user can join, see role-filtered view, post messages
- 1 custom role defined and working (e.g., hardware_safety_reviewer for ViPLC)
- 0 P0 bugs, < 5 P1 bugs

---

## Vòng 3 — Open Ecosystem (Tuần 11-15)

**Mission**: External agents (not just Claude Desktop) can join. n8n recipe published. OAuth 2.1 ready.

### Tuần 11 — OAuth 2.1 + DCR

- [ ] Implement OAuth 2.1 authorization server
- [ ] Dynamic Client Registration endpoint
- [ ] Per-MCP-spec authorization metadata
- [ ] Scopes mapped to project + role
- [ ] Test with Anthropic's MCP test client

### Tuần 12 — Multi-vendor recipes

- [ ] Recipe doc: Cursor (verified working)
- [ ] Recipe doc: Windsurf
- [ ] Recipe doc: VS Code Copilot
- [ ] Recipe doc: Python script via mcp SDK
- [ ] Recipe doc: n8n custom node

### Tuần 13 — n8n integration

- [ ] Build n8n community node: `n8n-nodes-projectos`
- [ ] Trigger node: "On Rule Violation"
- [ ] Action node: "Post Message", "Create Task", "Propose Decision"
- [ ] Publish to npm + n8n community

### Tuần 14 — Marketplace (basic)

- [ ] Public role marketplace site (`/marketplace`)
- [ ] Community-contributed roles via PR
- [ ] One-click install (copy snippet to manifest)
- [ ] Versioning + signatures (V4 fully)

### Tuần 15 — Performance + stability

- [ ] Load test: 100 concurrent agents
- [ ] Optimize queries (EXPLAIN every hot path)
- [ ] Add Redis cache for project state + role permissions
- [ ] Partition kpi_measurements (pg_partman)
- [ ] Backup automation

### Vòng 3 Success

- 3+ MCP clients tested (Claude Desktop, Cursor, Python)
- 5+ community roles in marketplace
- n8n node published with ≥5 stars on GitHub
- Hosted demo instance running 7 days no downtime

---

## Vòng 4 — Polish & Launch (Tuần 16-20)

**Mission**: Public beta launch. Documentation complete. Hosted SaaS option available.

### Tuần 16 — Security hardening

- [ ] Security audit (use ECC security-reviewer agent + AgentShield)
- [ ] Penetration test (hire external — optional)
- [ ] CVE monitoring (Dependabot)
- [ ] Sensitive data redaction in audit log
- [ ] CSP headers + security policy
- [ ] **Verify all 3 fixes from audit landed**: idempotency, allow-list, atomic writes

### Tuần 17 — Production deployment

- [ ] Production Docker compose with Caddy auto-HTTPS
- [ ] Backup strategy (pg_dump daily, encrypted, off-site)
- [ ] Monitoring: Sentry + Prometheus + Grafana
- [ ] Status page (statuspage.io or self-hosted)
- [ ] Database backup restore tested

### Tuần 18 — Marketing site + docs

- [ ] Landing page (projectos.dev)
- [ ] Documentation site (Docusaurus complete)
- [ ] 10 video tutorials (5 min each)
- [ ] Blog post: "Why we built MCP-native PM tool"
- [ ] Demo project public (read-only browse)

### Tuần 19 — Buffer + final polish

- [ ] Bug fixes from beta users
- [ ] Performance tuning
- [ ] Documentation gaps filled
- [ ] Final security review

### Tuần 20 — Launch

- [ ] Soft launch: Twitter, personal network (Week 20)
- [ ] Hacker News "Show HN" (Week 20 + 1)
- [ ] Product Hunt launch (Week 20 + 2)
- [ ] Indie Hackers post (Week 20 + 3)
- [ ] Reach out to PMP/Agile community (LinkedIn, Reddit r/projectmanagement)

### Vòng 4 Success

After 20 weeks:
- v1.0 publicly available
- 100+ self-hosters
- 10+ hosted users
- 1+ external integration (n8n / Zapier)
- 5+ stars on HN, PH
- Founder confidence: "I'd build a startup on this"

---

## Sprint Cadence

Each "Tuần" = 1 sprint = 5-7 working days for solo founder.

| Sprint | Hours/week | Focus |
|---|---|---|
| Vòng 1A (3 sprints) | 35-40h | Engine + MCP foundation |
| Vòng 1B (3 sprints) | 35-40h | Web UI + first dogfood |
| Vòng 2 (4 sprints) | 30-35h | Polish + new users |
| Vòng 3 (5 sprints) | 30h | Ecosystem + adoption |
| Vòng 4 (5 sprints) | 25-30h | Launch prep + buffer |

Total: **~600 hours over 20 weeks** for v1.0. Sustainable cho solo founder (~30h/week avg).

---

## Risk Mitigation by Phase

| Risk | Phase to mitigate | Mitigation |
|---|---|---|
| MCP spec changes | V1 | Pin to 2025-06-18, monitor changelog |
| chokidar inotify exhaustion | V1 | Watch narrow scope, document limits |
| RLS bypass | V1 | dbForUser helper + integration test |
| Anthropic Claude Desktop bugs | V2 | Test with MCP Inspector first |
| Founder burnout | All | Mandatory 1 day off/week, scope discipline |
| User churn from V1 prototype | V2 | Onboarding flow + tutorials |
| Cost spike (Anthropic API) | V2 | We don't use Anthropic API; users do (mitigated by design) |
| OAuth complexity | V3 | Start with API keys, OAuth as additive |
| n8n integration breaks on update | V3 | Pin n8n version in CI tests |

---

## What's intentionally pushed to V2+

- Mobile app
- Tauri desktop wrap (V4 maybe)
- Voice / video calls
- File version control beyond git
- Per-document encryption
- SOC 2 / HIPAA certifications
- Marketplace v2 with revenue share
- Hosted SaaS multi-tenant billing
- AI-powered code reviewer (vs general code-reviewer role)

---

## Definition of Done (per sprint)

- [ ] All committed user stories: ✅ DONE or pushed explicitly to next sprint
- [ ] No P0/P1 bugs introduced
- [ ] Unit tests + integration tests pass
- [ ] Type check clean
- [ ] CLAUDE.md updated if architecture changed
- [ ] Demo possible (record 5-min video weekly)
- [ ] Sprint retro written → lessons logged

---

## Honest assessment (post audit re-baseline)

Looking at this updated roadmap:

- **Vòng 1A (3 tuần, engine + MCP)**: Realistic. Self-contained backend.
- **Vòng 1B (3 tuần, Web UI + dogfood)**: Realistic. UI work + integration testing.
- **Vòng 2 (4 tuần)**: Multi-user + custom roles. Could slip 1 week.
- **Vòng 3 (5 tuần)**: Marketplace + OAuth + n8n. May need scope cut nếu compress.
- **Vòng 4 (5 tuần, with buffer)**: Launch + docs + security audit.

Real estimate: **20 weeks** for v1.0 with some buffer.
Publicly communicate: **"~5 tháng"** (round up, leaves room for surprises).

If hit Vòng 1A success criteria → confidence engine works.
If hit Vòng 1B success criteria → confidence product is useful.
If miss either → re-assess fundamentally, don't push to Vòng 2.

**Don't ship Vòng 1B early just to hit 20-week target.** If Web UI isn't dogfood-able, that's product failure regardless of date.
