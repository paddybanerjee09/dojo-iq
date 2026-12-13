# Require athlete accounts and isolate private training data

Date: 2026-12-13

Status: Active

## Context

Athletes need to create accounts, supply their own training details and revisit footage across devices. The original development journal was synthetic and had no trusted identity.

## Decision

- Use Supabase Auth with request cookies, verified server identity and a shared first-sign-in profile form. The existence of the account's profile marks completed onboarding.
- Enforce ownership in PostgreSQL and Storage with RLS. Store typed profile fields and a private preferences object together. Use owner-scoped composite foreign keys throughout the folder tree and video library.
- Store recordings in a private bucket keyed by account and video UUID. Transfer files through the authenticated Storage client. Never derive access from editable display names, folder paths or user metadata.
- Keep editable civil training dates and immutable database submission times distinct. The browser reads video duration before upload. It is descriptive metadata, unsuitable for trusted measurements.
- Retire the development bypass and sample store. Never migrate local preview values to real accounts.

## Rationale

Email confirmation and optional providers can all create a session before any profile exists. Onboarding after verification supports those paths without collecting draft profiles for unconfirmed identities. Private objects keep the upload independent of the Next.js request size and maintain stable paths across edits. The signed-in user provides the authority for each write, with no application service-role credential.

## Consequences

The application requires a configured project and migrations for account access. A storage request and a database write are separate operations. The client removes a rejected upload when safe, checks ambiguous results, and removes files before deleting metadata. Failures may require reconciliation. Deletes cannot be undone. New accounts begin with an empty library.

## Affected Files

[Auth](../../src/features/auth/), [session verification](../../src/lib/supabase/), [workspace layout](../../src/app/app/layout.tsx), [workspace](../../src/features/workspace/), [migrations](../../supabase/migrations/), [database tests](../../tests/database.test.mjs).

## Related Decisions

Builds on [0001](0001-initial-architecture.md), replacing its static public page assumption with session-aware rendering. Supersedes [0002](../archive/decisions/0002-development-workspace.md).
