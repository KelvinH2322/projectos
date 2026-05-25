# Sprint Plan — Vòng 2 Tuần 10: Polish + Onboarding + Dogfood

**Sprint goal**: Final sprint of Vòng 2. Polish UX with error boundaries, loading
skeletons, smart home page redirect, onboarding flow, and mobile-responsive header.
Prepare the codebase for Vòng 3 (Open Ecosystem).

## Stories

| ID | Title | Estimate | Status |
|----|-------|----------|--------|
| T10-001 | Global error boundary + not-found pages | S | ✅ |
| T10-002 | Loading skeletons for key routes | M | ✅ |
| T10-003 | Home page → smart redirect + onboarding | M | ✅ |
| T10-004 | Empty states + UX polish | M | ✅ |
| T10-005 | CLAUDE.md update + sprint docs | S | ✅ |
| T10-006 | Verify + commit = END OF VÒNG 2 | S | ✅ |

## Files created

- `src/app/error.tsx` — Global client error boundary
- `src/app/not-found.tsx` — Custom 404 page
- `src/app/p/[slug]/error.tsx` — Project-level error boundary
- `src/app/p/[slug]/not-found.tsx` — Project not found page
- `src/app/portfolio/loading.tsx` — Portfolio loading skeleton
- `src/app/p/[slug]/dashboard/loading.tsx` — Dashboard loading skeleton
- `src/app/p/[slug]/tasks/loading.tsx` — Tasks loading skeleton
- `src/app/workspace/settings/loading.tsx` — Workspace settings loading skeleton
- `src/app/conversation/[channel]/loading.tsx` — Channel loading skeleton
- `src/components/ui/skeleton-card.tsx` — Reusable skeleton components
- `src/components/ui/empty-state.tsx` — Reusable empty state component

## Files modified

- `src/app/page.tsx` — Replaced Vòng 1A smoke test with smart redirect + onboarding
- `src/app/conversation/page.tsx` — Better empty state when no channels
- `src/components/AppHeader.tsx` — Mobile-responsive nav (icon-only on small screens)
- `CLAUDE.md` — Updated for Vòng 2 completion

## Cumulative stats (end of Vòng 2)

- 253 tests across 20 files — all passing
- 26 routes (ƒ dynamic + ○ static)
- TypeScript strict — zero errors
- 10 sprints complete (Tuần 1–10)
- Error boundaries: global + project-level
- Loading skeletons: 5 key routes
- Onboarding: smart redirect + getting-started checklist

## Vòng 2 Summary (Tuần 7–10)

| Sprint | Delivered |
|--------|-----------|
| Tuần 7 | Multi-project model, portfolio dashboard, project switcher, Drizzle adapter, resource utilization |
| Tuần 8 | Custom roles via manifest, roles settings UI, extends chain, MCP integration |
| Tuần 9 | Lazy DB init, store providers, session helpers, auth guards, workspace members, DB seed |
| Tuần 10 | Error boundaries, loading skeletons, smart home page, onboarding, mobile UX, CLAUDE.md |

## Ready for Vòng 3

The codebase is ready for Vòng 3 — Open Ecosystem (Tuần 11–15):
- OAuth 2.1 + Dynamic Client Registration
- Multi-vendor recipes (Cursor, Windsurf, VS Code)
- n8n integration node
- Basic marketplace
- Performance + stability
