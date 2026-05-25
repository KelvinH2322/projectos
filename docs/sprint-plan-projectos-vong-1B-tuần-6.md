# Sprint Plan — ProjectOS Vòng 1B Tuần 6 (FINAL of Vòng 1)

**Sprint ID:** vong-1B-tuần-6
**Sprint Goal:** Settings UI complete + ViPLC migration tool ready. Founder can configure agents, tune rules, edit manifest, and import an existing markdown project — preparing the stack for first dogfood.
**Source spec:** `docs/spec-v2/07-UI-DESIGN.md` §Section 3 (Settings) + `docs/spec-v2/06-MANIFEST-AND-FILES.md`

## Sprint Inventory

- **Epic:** Vòng 1B Web UI + Dogfood
- **Stories:** 8
- **Estimated Total Points:** 20 SP

## Stories

### T6-001: Settings store + demo seed (3 SP)
- `src/lib/settings/store.ts`: members, agents, rule config, manifest text
- `InMemorySettingsStore` + demo seed

### T6-002: Members tab (2 SP)
- `/p/[slug]/settings/members` — humans list with roles + invite stub

### T6-003: Agents tab + API key flow (4 SP)
- `/p/[slug]/settings/agents` — agent list with status, role primary indicator
- Add Agent dialog → calls `generateApiKey()` → shows once with Claude Desktop snippet
- Rotate key + revoke server actions

### T6-004: Rules tuning UI (3 SP)
- `/p/[slug]/settings/rules` — 5 rule cards with current config
- Edit WIP limit, decision latency threshold, output_activity window
- Server actions persist to in-memory config

### T6-005: Manifest editor (2 SP)
- `/p/[slug]/settings/manifest` — textarea with YAML preview
- Save → write to in-memory; validation via existing Zod schema
- Monaco deferred to Vòng 2

### T6-006: Settings layout + sub-nav (2 SP)
- `/p/[slug]/settings/layout.tsx` with vertical sub-nav (Members, Agents, Rules, Manifest, Audit)

### T6-007: ViPLC migration script (3 SP)
- `scripts/migrate-viplc.ts` — reads `~/viplc/manifest.yaml` + docs/*
- Outputs ProjectOS-compatible project seed JSON
- Documentation: how to run + verify

### T6-008: Verify + commit Tuần 6 = end of Vòng 1 (1 SP)
- Type check, all tests pass, build succeeds
- Commit: `feat(vong-1B): Tuần 6 — Settings + migration tool (end of Vòng 1)`
- Update bmm-workflow-status.yaml: vòng-1B complete

## Deferred (intentional)

- Postgres binding for settings persistence
- Monaco editor (textarea V1)
- Audit log viewer UI (data exists in `audit_log` table, viewer V2)
- Email-based agent invite (V2)
- Real ViPLC dogfood (requires running stack — separate retro after this sprint)

## Definition of Done

- All 6 settings sub-routes rendered
- Type check clean
- 218+ tests pass
- Production build succeeds
- Migration script type-clean (runtime test next session with real ViPLC)
