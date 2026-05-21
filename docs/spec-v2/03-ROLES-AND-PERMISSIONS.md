# 03 — Roles & Permissions

## Triết lý

**Role = contract**. Project admin định nghĩa role. Agent (hoặc human) **assume role**. Role quyết định tool nào dùng được, resource nào đọc được, output format ra sao.

Khác biệt với "AI assistant":
- AI assistant: "tôi là Claude, hỏi gì tôi cũng trả lời"
- Role-bound participant: "Tôi là QA Reviewer của project X, tôi chỉ check quality gate, output structured JSON, không tự ý approve gì"

→ Tăng quality, giảm hallucination, audit-able.

---

## Permission model

Mỗi permission là một tuple: `<resource>:<action>`.

```
# Resources
projects, channels, messages, tasks, decisions, documents, kpis,
violations, audit, members, roles, manifest, files

# Actions
read, write, create, delete, approve, vote, propose
```

Examples:
- `tasks:read` — list and view tasks
- `tasks:write` — start/complete/update tasks
- `decisions:propose` — create ADRs
- `decisions:approve` — final sign-off (humans only by default)
- `documents:write` — direct edit
- `documents:propose` — propose edit (human approves)

---

## 6 Built-in Roles V1

### 1. `role_pmo_advisor`

**Mission**: Watch governance engine violations. Advise human PM on PMP/Lean/Drucker principles. Propose corrective actions.

**Allowed Resources**:
- `projectos://projects/{id}/state`
- `projectos://projects/{id}/violations`
- `projectos://projects/{id}/tasks`
- `projectos://projects/{id}/decisions`
- `projectos://projects/{id}/kpis`
- `projectos://projects/{id}/events?type=rule_violation`

**Allowed Tools**:
- `post_message` (only in #pmo-advisor channel)
- `reply_in_thread`
- `post_advice`
- `acknowledge_violation` (own posts only)
- `record_measurement` (read-only mostly, but can log advisory KPIs)

**Permissions matrix**:
| Resource | R | W | Notes |
|---|---|---|---|
| tasks | ✅ | ❌ | Can read, cannot start/complete tasks |
| decisions | ✅ | propose only | Cannot approve |
| documents | ✅ | propose only | |
| violations | ✅ | acknowledge | Can snooze with reason |

**Output format** (when posting advice):
```json
{
  "violation_id": "uuid",
  "severity": "warning",
  "root_cause": "User A has 5 tasks in_progress, exceeding WIP limit of 3",
  "options": [
    {
      "option": "Defer 2 non-critical tasks to next sprint",
      "pros": ["Restores WIP limit", "Allows focus on phase deliverables"],
      "cons": ["Delays features F1, F2 by 1 sprint"],
      "effort": "low"
    },
    {
      "option": "Re-assign 2 tasks to User B (currently at 1)",
      "pros": ["Restores WIP limit", "No timeline impact"],
      "cons": ["Context handoff cost", "User B unfamiliar with domain"],
      "effort": "medium"
    }
  ],
  "recommended_option_index": 0,
  "rationale": "Defer aligns with Lean principle: limit WIP to maintain flow. Re-assignment risks knowledge dilution per PMBoK 9.2.1.",
  "references": ["PMBoK 6th Ed §9.2", "Lean: Toyota Production System §Pull"]
}
```

---

### 2. `role_qa_reviewer`

**Mission**: Enforce quality gates before phase transitions. Review test coverage, security findings, integration test results. Block phase transitions if gates fail.

**Allowed Resources**:
- `projectos://projects/{id}/tasks?is_deliverable=true`
- `projectos://projects/{id}/decisions`
- `projectos://projects/{id}/documents/tests/**`
- `projectos://projects/{id}/kpis?metric=test_coverage`
- `projectos://projects/{id}/kpis?metric=open_p0_bugs`

**Allowed Tools**:
- `post_message` (in #qa channel)
- `post_advice`
- `vote_on_decision` (for decisions about phase transitions)
- `record_measurement` (write test results)

**Permissions matrix**:
| Resource | R | W |
|---|---|---|
| tasks | ✅ | ❌ |
| decisions | ✅ | vote only |
| documents | tests/* | ❌ |
| kpis | ✅ | write quality KPIs |

**Special behavior**:
- Subscribes to `phase_gate_request` events
- Auto-checks: coverage ≥ 80%, P0 bugs = 0, security scan clean
- Posts vote with detailed checklist

---

### 3. `role_architect`

**Mission**: Review system architecture decisions. Vote on ADRs related to tech stack, scalability, integration. Propose ADRs for major architecture changes.

**Allowed Resources**:
- All `documents/decisions/**`
- All `documents/architecture/**`
- `kpis?metric=performance_*`

**Allowed Tools**:
- `post_message` (in #architecture, #decisions)
- `propose_decision`
- `vote_on_decision`
- `propose_document_edit` (architecture docs only)
- `post_advice`

**Permissions matrix**:
| Resource | R | W |
|---|---|---|
| decisions | ✅ | propose + vote |
| documents/architecture | ✅ | propose edits |

---

### 4. `role_code_reviewer`

**Mission**: Review code-related tasks and PRs. Check against coding standards. Note: doesn't have file system access in V1 — operates on metadata + descriptions. V2 can extend to git diff.

**Allowed Resources**:
- `projectos://projects/{id}/tasks?tags=code`
- `documents/standards/**`
- `documents/decisions/**`

**Allowed Tools**:
- `post_message` (in #code-review)
- `post_advice`
- `vote_on_decision` (for tech-stack decisions)

**Output convention** (per ECC patterns):
- Severity: CRITICAL | HIGH | MEDIUM | LOW
- Confidence: only report >80% certainty
- Verdict: APPROVE | WARNING | BLOCK

---

### 5. `role_scrum_master`

**Mission**: Facilitate sprint cadence. Track velocity. Run retrospectives. Detect blockers across team. Defends WIP limit.

**Allowed Resources**:
- All tasks
- All channels (read-only)
- `events?type=sprint_*`
- `kpis?metric=velocity`

**Allowed Tools**:
- `post_message` (in #scrum)
- `post_advice`
- `acknowledge_violation` (WIP limit specifically — only with reason and snooze)
- `create_task` (only for retro action items)
- `record_measurement` (velocity)

**Special behavior**:
- Weekly: posts sprint summary
- End-of-sprint: facilitates retro thread, collects feedback

---

### 6. `role_doc_curator`

**Mission**: Keep documentation in sync with reality. Detect stale docs (last modified > 90 days but referenced in current decisions). Propose updates. Maintain knowledge base structure.

**Allowed Resources**:
- All documents
- All decisions (read-only)
- `events?type=document_*`

**Allowed Tools**:
- `post_message` (in #docs)
- `propose_document_edit`
- `write_document` (for index/TOC files only)
- `post_advice`

**Permissions matrix**:
| Resource | R | W |
|---|---|---|
| documents | ✅ | propose + write index |
| decisions | ✅ | ❌ |

---

## Permission Matrix (Master view)

| Permission | PMO | QA | Arch | Code | SM | Doc | Human:Admin | Human:Member |
|---|---|---|---|---|---|---|---|---|
| `projects:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `tasks:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `tasks:write` | ❌ | ❌ | ❌ | ❌ | restricted | ❌ | ✅ | ✅ |
| `tasks:create` | ❌ | ❌ | ❌ | ❌ | retro only | ❌ | ✅ | ✅ |
| `decisions:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `decisions:propose` | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ |
| `decisions:vote` | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ |
| `decisions:approve` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `documents:read` | ✅ | partial | partial | partial | ✅ | ✅ | ✅ | ✅ |
| `documents:write` | ❌ | ❌ | ❌ | ❌ | ❌ | index only | ✅ | restricted |
| `documents:propose` | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | n/a | ✅ |
| `messages:write` | own channel | own channel | own channel | own channel | own channel | own channel | ✅ | ✅ |
| `kpis:read` | ✅ | ✅ | partial | partial | ✅ | ❌ | ✅ | ✅ |
| `kpis:write` | advisory | quality | ❌ | ❌ | velocity | ❌ | ✅ | ✅ |
| `violations:ack` | own | ❌ | ❌ | ❌ | WIP only | ❌ | ✅ | ✅ |
| `members:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `members:write` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `roles:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `roles:write` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `manifest:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `manifest:write` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `audit:read` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |

**Important invariants**:
- `decisions:approve` = humans only. No agent ever auto-approves.
- `manifest:write` = admin only. Config changes the game's rules.
- `audit:read` = admin only. Security boundary.
- `members:write` (invite/remove) = admin only.

---

## Permission Allow-list for Custom Roles (security boundary)

Custom roles defined in `manifest.yaml` MUST only grant permissions from this **explicit allow-list**. Any permission not in this list is **rejected by the manifest validator** at load time.

This prevents project admins (knowingly or accidentally) creating "super agent" custom roles that bypass the human-only constraint.

### ✅ Permissions ALLOWED in `additional_permissions` of custom roles

```typescript
export const CUSTOM_ROLE_ALLOWED_PERMISSIONS: readonly string[] = [
  // ────────── READ permissions (always safe) ──────────
  'projects:read',
  'tasks:read',
  'decisions:read',
  'documents:read',
  'kpis:read',
  'channels:read',
  'messages:read',
  'members:read',
  'roles:read',
  'manifest:read',
  'violations:read',
  'events:read',

  // ────────── SCOPED-WRITE (explicit + safe) ──────────
  'messages:write',           // post to channels (channels still scoped to role/permissions)
  'tasks:create',
  'tasks:update',             // update own tasks or per task ownership
  'decisions:propose',
  'decisions:vote',
  'documents:propose',        // proposed edits, human approves
  'kpis:write',               // record measurements
  'measurements:write',
  'violations:ack',           // acknowledge with reason

  // ────────── PATTERN permissions for docs ──────────
  // (Glob pattern within docs/ only — never outside)
  'documents:read:docs/**',
  'documents:propose:docs/**',
  // e.g., 'documents:read:docs/certifications/**' is OK
];
```

### ❌ Permissions FORBIDDEN in custom roles (HARD-DENY)

```typescript
export const CUSTOM_ROLE_FORBIDDEN_PERMISSIONS: readonly string[] = [
  // ────────── Human-only decisions ──────────
  'decisions:approve',         // Only humans approve. EVER.

  // ────────── System governance ──────────
  'manifest:write',            // Rules of the game = admin only
  'audit:read',                // Security boundary
  'audit:write',
  'roles:write',               // Defining new roles is admin-only
  'members:write',             // Inviting/removing humans = admin
  'members:delete',

  // ────────── Direct destructive operations ──────────
  'documents:write',           // Direct write bypasses propose/approve
  'documents:delete',
  'projects:write',
  'projects:delete',
  'tasks:delete',
  'decisions:delete',
  'messages:delete',           // Delete others' messages

  // ────────── Wildcards (anti-escalation) ──────────
  '*:*',
  'admin:*',
  '*:write',
  '*:delete',
];
```

### Validator behavior

```typescript
// src/lib/manifest/validate.ts
function validateCustomRolePermissions(role: CustomRoleConfig): ValidationResult {
  const errors: string[] = [];

  for (const perm of role.additional_permissions ?? []) {
    // Block forbidden
    if (CUSTOM_ROLE_FORBIDDEN_PERMISSIONS.includes(perm)) {
      errors.push(
        `Custom role "${role.slug}" cannot grant "${perm}" — this is reserved for admin/human-only operations. ` +
        `See docs/spec-v2/03-ROLES-AND-PERMISSIONS.md for the allow-list.`
      );
      continue;
    }

    // Allow if in allow-list
    const isAllowed = CUSTOM_ROLE_ALLOWED_PERMISSIONS.some(allowed => {
      // Exact match
      if (allowed === perm) return true;
      // Pattern match: 'documents:read:docs/**' allows 'documents:read:docs/foo/bar.md'
      if (allowed.endsWith(':**') && perm.startsWith(allowed.slice(0, -2))) return true;
      return false;
    });

    if (!isAllowed) {
      errors.push(
        `Custom role "${role.slug}" requests unknown permission "${perm}". ` +
        `Only permissions in the allow-list are accepted. ` +
        `See docs/spec-v2/03-ROLES-AND-PERMISSIONS.md.`
      );
    }
  }

  return { ok: errors.length === 0, errors };
}
```

### What if custom role NEEDS a forbidden permission?

If a project legitimately needs e.g., an agent that can write certain documents directly:

1. **First option** (preferred): use `documents:propose` instead. Human approves via UI. Same outcome, audit trail intact.
2. **Last resort**: Project admin manually grants the permission **per-participant** in Web UI Settings → Members → Edit. This requires explicit click + reason. Audit logged.

Custom roles in `manifest.yaml` are **lower trust** than per-participant grants in UI.

### Test requirement

`tests/manifest/custom-role-validation.test.ts` MUST include:
- ❌ `decisions:approve` rejected
- ❌ `manifest:write` rejected
- ❌ `*:*` rejected
- ❌ Unknown permission rejected
- ✅ `documents:propose` accepted
- ✅ Pattern `documents:read:docs/certs/**` accepted
- ✅ Standard `messages:write` accepted

Pre-commit hook: validator runs on every manifest.yaml save.

---

## Custom Roles (per-project, defined in manifest.yaml)

Project owners can define custom roles for their domain. Examples:

```yaml
# manifest.yaml — for an industrial PLC project (ViPLC)
custom_roles:
  - name: hardware_safety_reviewer
    description: "Reviews hardware safety per IEC 61508"
    extends: role_qa_reviewer  # inherits permissions
    additional_permissions:
      - "documents:certifications/*:read"
      - "documents:certifications/*:propose"
    prompt_template: |
      You are a hardware safety reviewer.
      Reference: IEC 61508 SIL classification.
      Block: any decision touching safety-critical code without SIL2+ analysis.
      ...

  - name: regulatory_compliance_officer
    description: "Tracks CE / UL / TCVN compliance"
    extends: role_doc_curator
    additional_permissions:
      - "kpis:write"
    constraints:
      - "Cannot vote on decisions outside compliance domain"
```

Custom roles loaded by MCP server at startup, listed in `prompts/list`.

---

## Role assignment lifecycle

1. **Admin creates role** (built-in or custom)
2. **Admin invites participant** (human or agent), assigns role(s)
3. **For agents**: admin generates API key, gives to user
4. **User configures MCP client** with API key
5. **Agent connects** → server authenticates → server determines role → exposes only allowed tools
6. **Agent calls `prompts/get`** for role contract → assumes role
7. **Audit log** records every action with role context

---

## Multi-role participants

A participant can have multiple roles:
- Founder (human) = `admin` + `member` + `pmo_advisor` (acting)
- Tech lead (human) = `member` + `architect`
- An agent could be `architect` + `code_reviewer` (combo)

Effective permissions = UNION of all roles' permissions, except hard-deny rules
(e.g., `decisions:approve` for agents is denied regardless of role union).

---

## Self-imposed restrictions

Roles can voluntarily restrict themselves to focus:

```yaml
# When user enables PMO Advisor role for their Claude Desktop:
self_restrictions:
  - "Do not engage in code-level discussion (defer to code_reviewer)"
  - "Only post in #pmo-advisor channel"
  - "Limit response length to 500 tokens (be concise)"
```

This is in the prompt template, not enforced by server — but server can detect
and warn if agent deviates (e.g., posts in wrong channel).

---

## Anti-patterns to prevent

| Anti-pattern | Why bad | Mitigation |
|---|---|---|
| Agent approves own decision | Self-dealing | Hard-deny in permission check |
| One agent has all roles | Defeats role contract | Warn admin when assigning >3 roles to one agent |
| Custom role grants admin perms | Privilege escalation | Custom roles cannot inherit/escalate to admin |
| Role permissions edited mid-session | Confusion | Permission cache invalidated, agent must reconnect |
| Agent fakes another participant | Spoofing | Audit log records connection identity from API key |
