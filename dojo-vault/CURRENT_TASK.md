# Current Task

Status: Verification
Last Updated: 2026-12-13

## Objective
Connect the landing page and athlete workspace to Supabase Auth, onboarding, PostgreSQL and private video storage. Retire the development preview.

## Acceptance Criteria
- A verified account and completed athlete profile protect every workspace entry point. New accounts answer onboarding questions and start empty.
- Athlete data persists under owner-only RLS. Private footage can be uploaded, viewed and deleted by its owner. No service role, demo records or preview fallback.
- Verify isolation, auth transitions, real UI states, accessibility, lint, types, build and tests. Document setup and any checks requiring a connected project.

## Current Plan
1. Define a versioned schema and storage policies and exercise them with isolated test identities.
2. Implement authentication, redirects, sign-out and landing links.
3. Collect the athlete profile, load real data and persist workspace changes. Add private upload and playback.
4. Verify, reconcile guides and replace the preview decision.

## Current Decisions
- Planned server cookie verification, email/password and opt-in OAuth use the installed Supabase clients. Route first sign-in through onboarding so confirmation and OAuth work with the same flow.
- Planned relational profiles, folders and videos with owner-scoped foreign keys, database policies and an immutable private object key per video. Use the signed-in client for file transfers to avoid proxying footage through Next.js.
- Keep the dark theme, field styles, existing dialogs, condensed headings and motion tokens. Use visible form labels, inline errors and a real upload action in place of unavailable analysis. No new fonts or palette.

## Completed Work
- Wrote the SQL migration, owner-based policies and adversarial PostgreSQL tests. Added PGlite as a development dependency so CI can run SQL without Docker.
- Started session verification, auth, onboarding and workspace data adapters. Confirmed the storage contract uses private UUID paths and a 50 MiB limit for MP4, WebM and MOV. Remove objects through the signed-in Storage API before deleting their records. Deletion is permanent.

## Known Issues and Blockers
The initial Supabase authorization issue was resolved after the user created Dojo IQ. Docker is unavailable. Verify browser flows with an isolated test service and check hosted policies separately without sending emails.

## Verification Status
All nine isolated PostgreSQL checks passed after fixing a test fixture. Inspected the empty Dojo IQ project, applied the migration and matched its local version to hosted history. Verified RLS on all four tables and checked the private bucket and grants. Configured the ignored local environment with only public values.

The hosted isolation test used a rolled-back transaction with two temporary users. It verified allowed owner reads and denied cross-account reads and updates. The hosted security advisor flagged execution grants on the built-in RLS event trigger. Restricted those grants to internal use while retaining the trigger. A fresh security scan returned no findings. The performance advisor reports the new folder index as unused on the empty project.

Email signup, login, code exchange, local sign-out, session refresh and landing links implemented. Scoped lint and callback origin checks passed. Google and Apple only appear for explicitly configured providers.

## Next Action
First sign-in and profile validation passed scoped checks. Headless Chrome reached the empty athlete home, Directory and signed-in landing CTAs with a temporary local Auth and Storage fixture. The initial browser attempt hit an existing dev server lock. The fixture now uses an isolated build path temporarily.

All 32 tests passed, including the upload compensating cleanup tests. Verified hosted email signup and confirmation are enabled and guest REST requests are denied using the system trust store. Dashboard redirect settings are unavailable through the connector. Edge automation was not approved.

Finish upload, deletion and sign-out checks. Phone review caught inherited button sizing in the upload form, and a browser-generated WebM had no duration header. Scope the selector and handle these recordings, then repeat browser checks. Revert isolated dev setup, run production smoke tests and reconcile documentation.
