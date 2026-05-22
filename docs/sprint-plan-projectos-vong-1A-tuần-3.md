# Sprint Plan — ProjectOS Vòng 1A Tuần 3

**Sprint ID:** vong-1A-tuần-3
**Sprint Goal:** MCP Server operational — auth via API keys, permission-checked tool calls, audit log on every action.
**Duration:** 7 days
**Project Level:** 4 (Enterprise)
**Agent:** Scrum Master (BMAD)
**Source spec:** `docs/spec-v2/02-MCP-SERVER-CONTRACT.md` + `docs/spec-v2/03-ROLES-AND-PERMISSIONS.md` + `docs/spec-v2/08-AUTH-AND-INTEGRATION.md`

---

## Sprint Inventory

- **Epic:** Vòng 1A Engine + MCP Foundation
- **Stories:** 7
- **Estimated Total Points:** 24 SP
- **Capacity:** ~35 SP/week → 11 SP buffer

---

## Stories

### STORY-V1A-T3-001: API Key crypto + verification

**Priority:** Must Have
**Story Points:** 3

**User Story:** As an admin, I want secure API keys generated for agents so MCP clients can authenticate without leaking secrets.

**Acceptance Criteria:**
- [ ] `src/lib/auth/apikey.ts`: `generateApiKey()`, `hashApiKey(key)`, `verifyApiKey(plain, hash)`
- [ ] Format: `projectos_pat_<48 hex chars>`
- [ ] Stored as bcrypt hash + first-18 chars as searchable prefix
- [ ] Constant-time comparison
- [ ] Unit tests: generate format, hash/verify roundtrip, wrong key fails

### STORY-V1A-T3-002: 6 built-in roles + permission resolver

**Priority:** Must Have
**Story Points:** 4

**User Story:** As an MCP tool handler, I want to check if a participant's roles grant a specific permission so I can deny actions outside the role contract.

**Acceptance Criteria:**
- [ ] `src/lib/auth/roles.ts`: 6 built-in role definitions (pmo_advisor, qa_reviewer, architect, code_reviewer, scrum_master, doc_curator)
- [ ] Each role has `permissions[]` + `allowedTools[]` + `allowedResources[]`
- [ ] `hasPermission(roles[], permission)` resolver — UNION across roles
- [ ] Hard-deny enforcement: decisions:approve, manifest:write, etc. blocked regardless
- [ ] Custom roles merge via `extends`
- [ ] Unit tests: ≥15 cases (each role + escalation attempts + multi-role)

### STORY-V1A-T3-003: Tool handler framework + audit wrapper

**Priority:** Must Have
**Story Points:** 4

**User Story:** As a developer, I want a `defineTool(spec, handler)` helper that auto-checks permissions and writes audit log so all tools follow the same contract.

**Acceptance Criteria:**
- [ ] `src/lib/mcp/tool.ts`: `Tool` type + `defineTool(spec, handler)` factory
- [ ] Handler wrapped with: permission check → input validation (Zod) → execute → audit log
- [ ] Returns structured result or error code (-32001 perm denied, -32003 validation)
- [ ] Audit adapter injected (testable without DB)
- [ ] Unit tests: deny on missing perm, validate input, audit always written even on failure

### STORY-V1A-T3-004: Implement 6 core tools

**Priority:** Must Have
**Story Points:** 6
**Note:** Implements 6/12 tools — others (post_message, propose_decision details, etc.) deferred to Tuần 4 once channels table populated.

**Acceptance Criteria:**
- [ ] `src/lib/mcp/tools/create-task.ts`
- [ ] `src/lib/mcp/tools/start-task.ts`
- [ ] `src/lib/mcp/tools/complete-task.ts`
- [ ] `src/lib/mcp/tools/record-measurement.ts`
- [ ] `src/lib/mcp/tools/acknowledge-violation.ts`
- [ ] `src/lib/mcp/tools/post-advice.ts`
- [ ] Each: spec (name, description, Zod input schema), handler, audit hooks
- [ ] Each: ≥2 unit tests (success + permission denied)

### STORY-V1A-T3-005: Tool registry + dispatcher

**Priority:** Must Have
**Story Points:** 2

**User Story:** As an MCP server, I want a registry of all tools so I can list/call them dynamically.

**Acceptance Criteria:**
- [ ] `src/lib/mcp/tools/index.ts`: `ALL_TOOLS` registry
- [ ] `src/lib/mcp/dispatcher.ts`: `dispatchTool(name, params, ctx)` finds + executes
- [ ] Returns standard JSON-RPC error format on unknown tool / invalid input
- [ ] Unit tests: dispatch known tool, unknown tool returns -32601

### STORY-V1A-T3-006: MCP server skeleton (stdio + HTTP)

**Priority:** Should Have (deferred work OK)
**Story Points:** 4

**Note:** SDK wiring + transports — depends on running env. Initial skeleton with types only; full wiring next sprint.

**Acceptance Criteria:**
- [ ] Install `@modelcontextprotocol/sdk`
- [ ] `src/server/mcp/server.ts`: createServer() returns Server instance with tools/resources/prompts registered (skeleton)
- [ ] `src/app/api/mcp/route.ts`: Streamable HTTP transport stub (with auth middleware)
- [ ] Type check clean — runtime test next sprint

### STORY-V1A-T3-007: Verify + commit

**Priority:** Must Have
**Story Points:** 1

**Acceptance Criteria:**
- [ ] `npx tsc --noEmit` clean
- [ ] `npx vitest run` all pass (target: ≥100 tests)
- [ ] `npm run build` succeeds
- [ ] Commit: `feat(vong-1A): Tuần 3 — MCP server + auth + 6 tools`

---

## Definition of Done

- [ ] All acceptance criteria checked
- [ ] Unit tests with ≥80% coverage on new code
- [ ] No TypeScript errors
- [ ] CLAUDE.md updated if architecture changed

---

## Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| MCP SDK runtime needs DB | Skeleton with mocks; full wire in Tuần 4 |
| 12 tools too many for one sprint | Ship 6 now (high-value), 6 later when channels/decisions DB-bound |
| Permission resolver complexity | Reuse `validateCustomRolePermissions` from Tuần 1 |
| bcrypt slow in tests | Use lower cost (rounds=4) for test fixtures |
