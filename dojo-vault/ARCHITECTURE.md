# Implemented architecture

## Public application

[Next.js App Router](../src/app/) renders the root layout and landing page as Server Components. The build prerenders `/` and `/icon.png`. Requests for the page do not need a session, database or environment variables.

The [layout](../src/app/layout.tsx) supplies metadata and loads [global CSS](../src/app/globals.css). Tailwind v4 runs through PostCSS. Fontsource provides Barlow Condensed and Inter at build time. The [page](../src/app/page.tsx) uses Next Image for the local [WebP](../public/assets/logo.webp) and a native disclosure for its only interaction. See the [UI guide](../UI_GUIDE.md).

## Supabase boundary

- [Configuration](../src/lib/supabase/config.ts) validates the URL and publishable key on client creation. See [setup](../README.md#supabase).
- The [browser factory](../src/lib/supabase/client.ts) uses `createBrowserClient` from `@supabase/ssr`.
- The [server factory](../src/lib/supabase/server.ts) creates a client for each request using the asynchronous Next cookie store. It forwards cookie options in writable contexts. Server Components rely on the proxy for refresh writes.
- The [proxy](../src/proxy.ts) skips the root page, static assets and internal Next paths. It passes through without configuration. When configured, it calls `auth.getClaims()` on matching requests, forwards refreshed cookies to the current render and returns cookie and cache headers to the browser. It retains headers across multiple cookie writes.

The proxy performs session maintenance only. It grants no access. Check identity and authorize each protected operation at the point of data access. Keep responses containing session changes out of shared caches. There are no sign-in handlers or protected routes.

## Database and storage

The clients expose Supabase Auth, PostgreSQL access and Storage under the caller's session. No tables, policies, buckets, queries or uploads are defined. [Migrations](../supabase/migrations/) is the location for versioned SQL. User-owned data requires Row Level Security and private Storage policies before use. The app has no privileged client.

## Organization and constraints

Keep routes and layout in `src/app`, feature code in `src/features`, integration code in `src/lib` and genuinely shared UI, hooks and types in their respective directories. No video processing, pose model or AI service runs in this application. [The vault](_INDEX.md) is read directly by contributors and never imported by the app.

See [decision 0001](decisions/0001-initial-architecture.md) for the rationale and [README](../README.md) for commands.
