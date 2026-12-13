# Run analysis on the athlete's computer

Date: 2026-12-13

Status: Active

## Context

The private training library already records a submission when a video is saved. Large, high-frame-rate phone recordings exceed the 50 MiB Storage limit. Tracking can take longer than a web request and requires access to the original timeline. Footage and derived motion data are private.

## Decision

Keep Next.js as the authenticated UI and add one Python worker bound to IPv4 loopback in development. Generate a fresh internal credential on startup. Check the exact HTTPS host, browser origin, Supabase user and owner-scoped library metadata before forwarding operations. Use the existing private bucket and owner policies for a silent playback proxy. Use one generated video UUID across storage, library, jobs and review.

Keep the source, proxy, editable report, compressed time slices and original detections under the current Windows user's application data directory. Partition these by verified athlete. Derive corrections and interpretation from a numbered revision. Recheck missing library rows before removing local artifacts after deletion elsewhere.

## Rationale

This keeps expensive work off the request path, uses the existing GPU and avoids operating shared inference infrastructure. A private playback copy works in the current library. Storing each rerun as another video would distort submission streaks. Pure browser persistence would make large jobs and recovery unreliable.

## Consequences

- The local machine and OS account are trusted. Protect the account, disk and backups. Server checks isolate athletes in the app. Anyone with filesystem access to that OS account can read its files.
- A recording remains playable on other signed-in devices. Report review and reruns require this computer, the original profile and the analysis launcher. Production analysis routes are disabled.
- CPU support is slower. User-marked equipment and conservative temporal rules avoid additional segmentation weights. Interrupted processing can retry without a new library entry.
- External interpretation is optional, separately permissioned, bounded and tied to a specific report revision. Keep model estimates distinct from athlete edits.

## Affected files

[Launcher](../../scripts/analysis-dev.mjs), [worker](../../worker/service.py), [authenticated gateway](../../src/app/api/analysis/%5B...path%5D/route.ts), [report contract](../../src/features/workspace/analysis/contract.ts) and [feature](../features/video-analysis.md).

## Related decisions

[Initial architecture](0001-initial-architecture.md) and [athlete accounts](0003-athlete-accounts.md).
