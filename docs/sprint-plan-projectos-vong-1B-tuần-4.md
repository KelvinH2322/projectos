# Sprint Plan — ProjectOS Vòng 1B Tuần 4

**Sprint ID:** vong-1B-tuần-4
**Sprint Goal:** Conversation Hub functional — messages, channels, @mentions with primary-agent resolution, slash-command embeds. Web UI starts to feel like Slack.
**Duration:** 7 days
**Project Level:** 4
**Source spec:** `docs/spec-v2/07-UI-DESIGN.md` §Section 1 + `docs/spec-v2/06-MANIFEST-AND-FILES.md` §role_primary_for

---

## Sprint Inventory

- **Epic:** Vòng 1B Web UI + Dogfood
- **Stories:** 7
- **Estimated Total Points:** 19 SP

---

## Stories

### T4-001: Message + Channel service layer (4 SP)
- `src/lib/messages/service.ts` — domain service with injected adapter
- `MessageStore` interface: createChannel, listChannels, postMessage, listMessages, getThread
- InMemory implementation for tests
- ≥8 tests

### T4-002: @mention parser + primary-agent resolver (3 SP)
- `src/lib/messages/mentions.ts`
- Parse `@username`, `@role` from markdown content
- Resolve to participant IDs (with primary-agent logic per audit fix #1)
- Multi-agent role → only primary notified
- ≥10 tests

### T4-003: Slash command parser (2 SP)
- `src/lib/messages/slash-commands.ts`
- Parse `/adr 12`, `/task VPC-042`, `/violation V-789`, `/kpi test_coverage`
- Return structured refs for message metadata
- ≥6 tests

### T4-004: Message composer client component (3 SP)
- `src/components/conversation/MessageComposer.tsx` (`'use client'`)
- Textarea + send button
- Slash command hint dropdown
- @mention autocomplete (simple)
- Server action to submit

### T4-005: Channel list + message view components (4 SP)
- `src/components/conversation/ChannelList.tsx` (sidebar)
- `src/components/conversation/MessageList.tsx` (messages with author + time)
- `src/components/conversation/MessageBubble.tsx`
- shadcn-styled, accessible

### T4-006: Conversation Hub page wiring (2 SP)
- `src/app/(app)/conversation/page.tsx` — landing
- `src/app/(app)/conversation/[channel]/page.tsx` — channel view
- Server actions for post message
- Uses in-memory store for now; DB wiring in Tuần 5

### T4-007: Verify + commit (1 SP)
- Type check, all tests pass, build succeeds, commit

---

## Definition of Done
- ≥80% test coverage on new code
- All tests pass
- Build succeeds

---

## Deferred (intentional — needs running env)
- SSE polling for new messages
- Online presence indicator
- Postgres FTS search
- Real DB wiring (in-memory only this sprint)
- Pinned messages persistence
