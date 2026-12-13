# Implemented architecture

## Application and session boundary

The [Next.js App Router](../src/app/) renders a public landing page, account routes and the athlete workspace. Tailwind v4, Fontsource and local assets supply the [visual system](../UI_GUIDE.md). The [Next configuration](../next.config.ts) sets production HSTS. The hosting edge must handle TLS and redirect plaintext traffic.

- [Landing](features/landing-page.md) links to signup, login and the workspace. It uses the verified session to choose the primary action.
- [Supabase clients](../src/lib/supabase/) use a publishable key, browser and request cookies. The [proxy](../src/proxy.ts) refreshes the session with `getClaims()` and forwards refresh cookies and cache headers. The request-scoped `getUser()` helper verifies identity with Auth. No service-role key is required.
- [Account actions](../src/features/auth/actions.ts) support email and password, optional OAuth and local sign-out. The [callback](../src/app/auth/callback/route.ts) exchanges a PKCE code and redirects to a fixed route. Confirmation and provider redirects use a configured site origin.
- The default [development listener](../scripts/localhost.mjs) on localhost port 3000 passes encrypted traffic to Next on port 3443. Plain HTTP GETs receive a fixed HTTPS redirect. A fallback code on the HTTPS root goes to the callback via the development proxy. Production relies on the configured site URL and hosting edge.
- The [workspace layout](../src/app/app/layout.tsx) redirects unauthenticated requests to login, including when project configuration is absent. A verified user without a profile goes to [onboarding](../src/features/workspace/onboarding/). The create action checks the current identity and inserts that user's profile. A failed load is distinct from an absent row.
- The application never imports old preview data. Authorization is enforced by the database and Storage even for direct client access.

## Data and ownership

[SQL migrations](../supabase/migrations/) define an owner-only model. RLS excludes unauthenticated requests and anonymous sign-ins. Explicit grants limit writable columns. The private schema contains invoker functions for deriving an athlete ID and preventing folder cycles.

| Relation | Data and constraints |
| --- | --- |
| `profiles` | One row per Auth user, unique normalized username, optional training details, settings JSON and creation time |
| `folders` | Composite key of owner and folder UUID. Parent belongs to the same owner. Sibling names are unique ignoring case. |
| `videos` | Composite key of owner and video UUID. Optional folder belongs to the same owner. Metadata insert requires an existing private object. |
| `storage.objects` | Private `training-videos` bucket. Each object belongs to its uploader under `<account UUID>/<video UUID>`. No client overwrite or path update. |

The [loader](../src/features/workspace/load.ts) reads the current profile and pages through owned metadata by ID. [Row mappers](../src/features/workspace/records.ts) convert SQL fields to the [domain model](../src/features/workspace/model.ts). The browser receives only its own workspace and the email and provider needed by Settings. File bytes load on demand.

## Workspace state and writes

The [provider](../src/features/workspace/provider.tsx) shares one in-memory snapshot across workspace pages. A [persistence adapter](../src/features/workspace/persist.ts) writes changed rows through the signed-in client. Changes enter the snapshot after successful writes. Undo applies to reversible edits and moves. A reload fetches other devices' changes. This is a snapshot, with no live synchronization.

Training dates and times are editable civil values. PostgreSQL sets an immutable submission instant. [Calendar helpers](../src/features/workspace/dates.ts) apply the athlete's timezone to submissions and streaks. Home links to Timeline with submission grouping. Timeline also supports training dates.

[Upload](../src/features/workspace/upload.ts) validates a clip, transfers it with the signed-in Storage client and records its metadata. The browser supplies duration. The [player](../src/features/workspace/directory/player.tsx) downloads the authorized object to a temporary blob URL and revokes it on unmount. Deletion removes objects through Storage before deleting video rows and finally the folder tree. Storage and SQL calls are separate, so partial failures may require a reload and retry. Pose analysis is future work.

See [decision 0003](decisions/0003-athlete-accounts.md), [the workspace feature](features/athlete-workspace.md), [account flows](features/authentication-ui.md) and [setup](../README.md).
