# ProjectOS Spec v2 — MCP-Native Project Management OS

**Version:** 2.1 (Post-audit fixes applied)
**Status:** Design — Ready to build Vòng 1A
**Date:** Day 1

## Changelog v2.0 → v2.1 (audit fixes)

| Issue | Severity | File updated | Fix summary |
|---|---|---|---|
| MCP notification ordering + idempotency | HIGH | `02-MCP-SERVER-CONTRACT.md` §7 | Sequence numbers + idempotency keys + Redis dedup + replay buffer |
| Custom role privilege escalation | HIGH | `03-ROLES-AND-PERMISSIONS.md` | Hard allow-list of permissions + forbidden list + validator |
| @role mention coordination | CRITICAL | `06-MANIFEST-AND-FILES.md` | `role_primary_for` field → only primary agent notified |
| Manifest concurrent edit race | HIGH | `06-MANIFEST-AND-FILES.md` | Atomic writes + parser mutex + chokidar 1000ms |
| Roadmap timing unrealistic | HIGH | `09-ROADMAP.md` | 16 → 20 weeks; Vòng 1 split into 1A (engine) + 1B (UI) |

Refer to commit log: `git log --oneline --grep "audit-fix"`.

---

## Cốt lõi của v2 (3 nguyên tắc bất di bất dịch)

1. **PMP/Lean/Effectiveness là cơ sở lý thuyết** — không phải decoration. Engine 5 luật vận hành thi hành lý thuyết. App can thiệp dự án khi vi phạm.

2. **AI Agents là MCP CLIENTS, không phải feature trong app** — ProjectOS không gọi LLM. Anthropic SDK không tồn tại. Agents (Claude Desktop, Cursor, n8n, ...) connect từ ngoài qua MCP, assume role có sẵn, dùng tools whitelisted.

3. **Web UI là trung tâm trao đổi người-người + người-agent** — không chỉ dashboard. Bao gồm Conversation Hub (giống Slack), Project View (giống Linear), và Settings. Mọi message hiện ra ở UI, kể cả từ agents.

---

## So sánh v1 vs v2

| Aspect | v1 (cũ — KEEP cho reference) | v2 (mới — BUILD) |
|---|---|---|
| AI runtime | Trong app (Anthropic SDK) | Bên ngoài (MCP clients) |
| Vendor | Anthropic-only | MCP-agnostic |
| Agent identity | 5 fixed agents (CTO/CPO/...) | 6+ roles, custom-extensible |
| Cost model | App trả per-token | User mang Claude pro của họ |
| Chat UI | Trong app | **Vẫn trong app** — nhưng agents là participants từ ngoài |
| Schema | 22 tables (over-modeled) | 10 tables (right-sized) |
| Web UI scope | 7 modules | 3 sections: Conversation, Project View, Settings |
| Differentiator | "AI tích hợp" (ai cũng làm) | "MCP-native PM" (chưa ai có) |
| Build complexity | Cao (orchestrator, streaming, cost) | Trung bình (chỉ MCP server) |

v1 docs nằm ở `docs/spec/` — **không xóa**, là museum của con đường đã đi qua.

---

## Reading Path

### Quick understanding (1 giờ)
1. [01-VISION-AND-ARCHITECTURE.md](./01-VISION-AND-ARCHITECTURE.md) — Why + 5-layer picture
2. [02-MCP-SERVER-CONTRACT.md](./02-MCP-SERVER-CONTRACT.md) — Resources + Tools + Prompts
3. [09-ROADMAP.md](./09-ROADMAP.md) — Vòng 1 trong 3 tuần

### Implementation (3 giờ)
4. [05-DATABASE-SCHEMA.md](./05-DATABASE-SCHEMA.md) — 10 bảng
5. [04-GOVERNANCE-ENGINE.md](./04-GOVERNANCE-ENGINE.md) — 5 rules chi tiết
6. [03-ROLES-AND-PERMISSIONS.md](./03-ROLES-AND-PERMISSIONS.md) — 6 built-in + custom
7. [06-MANIFEST-AND-FILES.md](./06-MANIFEST-AND-FILES.md) — File-first convention
8. [07-UI-DESIGN.md](./07-UI-DESIGN.md) — 3 sections Web UI
9. [08-AUTH-AND-INTEGRATION.md](./08-AUTH-AND-INTEGRATION.md) — Auth + Claude Desktop hookup

### Examples
- [examples/manifest-industrial.yaml](./examples/manifest-industrial.yaml) — Sample cho ViPLC
- [examples/role-pmo-advisor.md](./examples/role-pmo-advisor.md) — Role contract
- [examples/role-qa-reviewer.md](./examples/role-qa-reviewer.md)
- [examples/claude-desktop-config.json](./examples/claude-desktop-config.json)

---

## Status Tracker

| # | Doc | Status | Notes |
|---|---|---|---|
| 00 | INDEX | ✅ | This file (v2.1) |
| 01 | VISION + ARCHITECTURE | ✅ | |
| 02 | MCP SERVER CONTRACT | ✅ + audit-fix | Section 7 notifications hardened |
| 03 | ROLES + PERMISSIONS | ✅ + audit-fix | Custom role allow-list added |
| 04 | GOVERNANCE ENGINE | ✅ | |
| 05 | DATABASE SCHEMA v2 | ✅ | |
| 06 | MANIFEST + FILES | ✅ + audit-fix | role_primary_for + concurrent safety |
| 07 | UI DESIGN v2 | ✅ | |
| 08 | AUTH + INTEGRATION | ✅ | |
| 09 | ROADMAP v2 | ✅ + audit-fix | 20 weeks, Vòng 1A/1B split |
| - | examples/* | ✅ | 4 files |

---

## Key Decisions Locked In

- **MCP transport**: stdio + SSE/HTTP both supported from V1
- **MCP discovery**: Manual config snippet (user paste vào Claude Desktop)
- **Roles V1**: 6 built-in + custom-extensible via manifest.yaml
  - PMO Advisor
  - QA Reviewer
  - Architect
  - Code Reviewer
  - Scrum Master
  - Documentation Curator
- **Storage**: File-first markdown + Postgres index (mirror)
- **Multi-user**: Từ V1 (NextAuth + RLS)
- **Security V1**: API key per participant + Postgres RLS + TLS
- **Conversation**: First-class trong Web UI (channels + threads + mentions, agents là participants)

---

## What's intentionally NOT in V1

- Anthropic SDK / direct LLM calls
- Agent builder UI (agents tự được tạo, không phải build trong app)
- Mobile app
- Real-time SSE for messages (poll-based V1, real-time V2)
- Voice / video
- File version control beyond git
- Backup / restore UI
- Multi-tenant billing (V3)
- Marketplace cho roles (V4)
