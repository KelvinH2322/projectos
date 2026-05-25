# Sprint Plan — Vòng 2 Tuần 8: Custom Roles via Manifest

**Sprint goal:** Enable project admins to define custom agent roles in
manifest.yaml, with full permission validation, extends chain resolution,
and a dedicated Roles management UI in project settings.

**Capacity:** ~13 SP across 6 stories

## Stories

### T8-001: Custom role resolver service (3 SP)
- `src/lib/auth/custom-roles.ts` — convert manifest `CustomRole` → `RoleDefinition`
- `resolveCustomRoles(manifestText)` — parse manifest, extract + convert
- `getAllRoles(customRoles)` — merge built-in + custom with dedup
- Handle extends chain (custom extends built-in or other custom)
- Tests in `tests/auth/custom-roles.test.ts`

### T8-002: Roles tab in settings UI (3 SP)
- Add "Roles" tab to `SettingsNav` (between Agents and Rules)
- `/p/[slug]/settings/roles/page.tsx` — REPLACE current governance rules page path
  - Actually: rename current `/settings/rules` to `/settings/governance`
  - New `/settings/roles` shows built-in + custom role cards
- Role card: name, slug, extends badge, permission count, tool count
- Custom role creation form (modal or inline) with live validation

### T8-003: Custom role CRUD + demo seed (2 SP)
- Add `CustomRoleRow` to settings types
- Add store methods: `listCustomRoles`, `saveCustomRole`, `deleteCustomRole`
- Demo seed: 2 custom roles for ViPLC:
  - `cert_auditor` (extends qa_reviewer + docs/certifications access)
  - `hardware_lead` (extends architect + tasks:create + kpis:write)

### T8-004: Role assignment in agents page (2 SP)
- Agents page shows both built-in and custom roles in role selector
- Agent detail shows effective permissions (resolved from role chain)
- Validation: warn if custom role not defined in manifest

### T8-005: MCP dispatcher integration (2 SP)
- Dispatcher loads custom roles when checking permissions
- `resolveProjectCustomRoles(projectId)` helper for dispatcher
- Test: agent with cert_auditor role can access docs/certifications/**

### T8-006: Verify + commit (1 SP)
- TypeScript clean, all tests passing, production build
- Commit: `feat(vong-2): Tuần 8 — custom roles via manifest`
