# Implemented architecture

## Public application

[Next.js App Router](../src/app/) prerenders `/`, `/login`, `/signup` and `/icon.png`. These routes require no session, database or environment variables.

The [layout](../src/app/layout.tsx) supplies metadata and loads [global CSS](../src/app/globals.css). Tailwind v4 runs through PostCSS. Fontsource provides Barlow Condensed and Inter at build time. Next Image serves the local [WebP](../public/assets/logo.webp). See the [UI guide](../UI_GUIDE.md).

- The [landing page](features/landing-page.md) composes server-rendered sections and a footer. Client code is confined to section navigation and viewport detection for one-time CSS animations. Native fragments and a checkbox provide the underlying page interactions.
- The [account screens](features/authentication-ui.md) share a route-group layout. They render on the server with local provider assets and disabled buttons. No provider SDK or Supabase client loads in these screens.
- [Next configuration](../next.config.ts) sets HSTS for production. The hosting edge must terminate TLS and redirect plaintext traffic. Development uses the Next HTTPS CLI with ignored local certificates. See [HTTPS setup](../README.md#https).

## Athlete workspace

The [workspace layout](../src/app/app/layout.tsx) serves five [workspace routes](features/athlete-workspace.md) only in development. The [proxy](../src/proxy.ts) handles this prefix before session maintenance. It skips authentication in development and returns 404 otherwise. The layout independently calls `notFound()` outside development. Neither request parameters nor stored data can enable the preview.

The [provider](../src/features/workspace/provider.tsx) mounts after hydration. One React context supplies the typed snapshot, current local day, preferences and edit operations to the header and all workspace pages. [Local storage](../src/features/workspace/preview.ts) reads and writes only the versioned development snapshot. No saved snapshot means [deterministic sample records](../src/features/workspace/sample.ts). Unsaved drafts and undo state are ephemeral.

The [model](../src/features/workspace/model.ts) contains UserProfile, UserPreferences, Folder and VideoRecord. Nullable parent IDs identify the root. Folder paths follow parent links. Video records store a folder ID, training metadata, tags, notes, a null thumbnail and unavailable analysis. Read-only submission instants and durations are independent of editable calendar dates and local times. [Grouping](../src/features/workspace/dates.ts), [analytics](../src/features/workspace/timeline/aggregate.ts) and [Directory operations](../src/features/workspace/directory/operations.ts) are pure functions.

Future production integration must replace the local provider's loading and mutation implementation with authorized operations. Derive ownership server-side, enforce RLS and private storage policies, and keep production data separate from the development key. See [decision 0002](decisions/0002-development-workspace.md).

## Supabase boundary

- [Configuration](../src/lib/supabase/config.ts) validates the URL and publishable key on client creation. See [setup](../README.md#supabase).
- The [browser factory](../src/lib/supabase/client.ts) uses `createBrowserClient` from `@supabase/ssr`.
- The [server factory](../src/lib/supabase/server.ts) creates a client for each request using the asynchronous Next cookie store. It forwards cookie options in writable contexts. Server Components rely on the proxy for refresh writes.
- The [proxy](../src/proxy.ts) skips the three public pages, static assets and internal Next paths. It passes through without configuration. When configured, it calls `auth.getClaims()` on matching requests, forwards refreshed cookies to the current render and returns cookie and cache headers to the browser. It retains headers across multiple cookie writes.

Session maintenance grants no access. Check identity and authorize each protected operation at the point of data access. Keep responses containing session changes out of shared caches. There are no sign-in handlers or authenticated user routes.

## Database and storage

The clients expose Supabase Auth, PostgreSQL access and Storage under the caller's session. No tables, policies, buckets, queries or uploads are defined. [Migrations](../supabase/migrations/) is the location for versioned SQL. User-owned data requires Row Level Security and private Storage policies before use. The app has no privileged client.

## Organization and constraints

Keep routes and layout in `src/app`, feature code in `src/features`, integration code in `src/lib` and genuinely shared UI, hooks and types in their respective directories. No video processing, pose model or AI service runs in this application. [The vault](_INDEX.md) is read directly by contributors and never imported by the app.

See [decision 0001](decisions/0001-initial-architecture.md) for the rationale and [README](../README.md) for commands.
