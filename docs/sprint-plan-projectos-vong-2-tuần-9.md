# Sprint Plan — Vòng 2 Tuần 9: Multi-user + Postgres Wire-up

**Sprint goal:** Enable the switch from InMemory stores to Drizzle/Postgres
via environment flag, add session-aware user context, and workspace
membership management.

**Capacity:** ~13 SP across 6 stories

## Stories

### T9-001: Lazy DB + store provider (3 SP)
- Refactor `src/lib/db/index.ts` → lazy initialization (don't throw at import)
- `src/lib/project/provider.ts` — `getStore()` returns DrizzleProjectStore or InMemory
- `src/lib/settings/provider.ts` — same pattern for SettingsStore
- Switch via `USE_DB=true` env var (DATABASE_URL must also be set)

### T9-002: Session helpers + user context (2 SP)
- `src/lib/auth/session.ts` — `getCurrentUser()` RSC helper
- `src/lib/auth/access.ts` — `requireWorkspaceMember()`, `requireProjectAccess()` guards
- Types for `SessionUser { id, email, name, image }`

### T9-003: Workspace member management (3 SP)
- `WorkspaceMemberRow` type in settings types
- Add to SettingsStore: `listWorkspaceMembers`, `inviteWorkspaceMember`, `removeWorkspaceMember`
- Enhance `/workspace/settings` with real member list + invite placeholder
- Demo seed: 2 workspace members

### T9-004: Auth-gated pages (2 SP)
- Wire `getCurrentUser()` into AppHeader (show user name/avatar)
- Portfolio + workspace pages show user-scoped data
- Graceful fallback for dev mode (no auth → show demo data)

### T9-005: DB seed script (2 SP)
- `scripts/seed-db.ts` — populate Postgres with demo data matching InMemory seeds
- Add `npm run db:seed` to package.json
- Document wire-up steps in a comment

### T9-006: Verify + commit (1 SP)
