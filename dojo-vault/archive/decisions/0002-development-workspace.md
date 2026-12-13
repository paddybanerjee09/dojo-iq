# Isolate the athlete workspace and separate training dates from submissions

Date: 2026-12-13

Status: Superseded by [0003 — Athlete accounts](../../decisions/0003-athlete-accounts.md)

## Context

Athletes need a demonstrable workspace before sign-in, upload or storage is available. A session can be recorded days before submission. Correcting its date must preserve the activity log.

## Decision

- Serve `/app` and its descendants only in development. Reject other environments in the proxy and layout. Use a separate browser data source with a versioned development key and no Supabase calls.
- Scope one typed provider to the workspace layout. Store records with stable IDs. Derive folder paths, submission groups and statistics from records.
- Treat training date and time as editable calendar fields. Store submission time as an immutable instant. Apply the user's timezone only when grouping or displaying instants and determining today.
- Carry a selected date and its basis in Timeline URLs. Use training by default. Request submission grouping when entering from Home's activity calendar.

## Rationale

A shared provider keeps edits consistent across screens without a separate state library. Independent fixture lists would multiply the state required to reconcile moves and edits. A production preview flag would introduce an unnecessary route around future authorization. A single date field would make the training history or the submission streak inaccurate.

## Consequences

The local preview is for fictional metadata only. Browser users can inspect it. There is no session identity, sync between tabs or cloud backup. A fresh reset regenerates dates. Local snapshots must never be imported automatically into a real account.

Replace the preview provider with authorized reads and mutations for production. Derive ownership from verified server identity. Enforce Row Level Security for all user-owned tables and private object policies before storing footage. Treat duration and submission time as authoritative server values.

## Affected Files

[Proxy](../../../src/proxy.ts), [workspace layout](../../../src/app/app/layout.tsx), [provider](../../../src/features/workspace/provider.tsx), retired preview adapter, [model](../../../src/features/workspace/model.ts), [calendar logic](../../../src/features/workspace/dates.ts), [Timeline](../../../src/features/workspace/timeline/).

## Related Decisions

[0001 — Initial architecture](../../decisions/0001-initial-architecture.md)
