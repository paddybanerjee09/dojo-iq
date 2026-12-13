# Current Task

Status: In Progress
Last Updated: 2026-12-13

## Objective
Build Phase 2, a development-only athlete workspace for reviewing synthetic training history and organizing video metadata. Preserve public and authentication screens.

## Acceptance Criteria
- Shared responsive header and five /app routes. Reject preview access outside development even with query strings or stored data.
- Persistent, resettable synthetic records, empty state, editable profile and preferences. No upload, authentication, analysis or real account data.
- Timezone-aware submission streaks and heatmap lead to the corresponding Timeline records. Editable training dates drive synchronized rail, week and month. Two submission charts share ranges.
- Searchable Directory supports nested folders, bulk management, validated edits, keyboard and touch alternatives, confirmations, feedback and undo.
- Verify domain logic, production exclusion, integrated workflow, responsive and accessible behavior, checks and documentation.

## Current Plan
1. Gate routes and share navigation, then implement domain, local preview and tests.
2. Profile/preferences, Home, Timeline rail, calendars and analytics.
3. Directory browsing, hierarchy, metadata and bulk operations, then Settings.
4. Verify synchronization, motion, accessibility and responsive layouts. Run repository checks, inspect renders and update permanent documentation. Review and commit each milestone separately.

## Current Decisions
- Planned server layout check and isolated development storage adapter behind a typed provider. Defer any real access until server authorization, RLS and private storage are in place. Keep public screens unchanged.
- Keep ISO calendar dates distinct from instants. Group submissions by configured timezone and carry the date basis in Timeline URLs to avoid losing backdated entries. Derive paths, counts, durations and streaks on demand.
- Extend the project guide for an athlete scanning sessions after practice. Keep the sticky frame, dark surfaces, Barlow Condensed figures and Inter controls. Lead Home with a horizontal identity and streak, then the disabled red action and green submission matrix. Use a blue reference marker and structural cues to distinguish selections, with shared short transitions, native dialogs and reduced-motion overrides. No extra theme or animation runtime.
- Consulted Impeccable and UI/UX Pro Max. The attached brief fixes layout and scope. Use the project guide, product overview and this file for all design context.

## Completed Work
Development gate, shared header, route shells and common controls. Added lucide-react for consistent line icons. Native dialogs will provide keyboard focus management. Node's built-in test runner reads the TypeScript domain directly.

## Verification Status
Targeted navigation lint passed. Initial repository typecheck saw unresolved imports in work in progress for sibling screens. Repeat after provider integration.

## Next Action
All 17 domain tests pass. In Chrome, created a folder, moved and renamed a video, edited its date and checked the new path and date in Timeline. Review Settings, then verify production denial and responsive interactions.
