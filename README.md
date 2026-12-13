# Dojo IQ

Computer vision and biomechanical performance analysis for martial artists.

The [landing page](dojo-vault/features/landing-page.md) introduces the planned training review workflow with the original fighters and an illustrative pose overlay. The [account screens](dojo-vault/features/authentication-ui.md) show unavailable provider controls. There are no accounts, OAuth requests, uploads, tracking models or analysis results.

## Local development

Use Node.js 24 LTS and pnpm 11.25.0 (pinned in [package.json](package.json)). From the repository root, run

```sh
pnpm install
pnpm dev
```

Open the [landing page](https://localhost:3000), [Log In](https://localhost:3000/login) or [Create Account](https://localhost:3000/signup). Public pages and the build work without environment variables.

### Athlete workspace preview

Open [the workspace](https://localhost:3000/app) directly during development. No sign-in or Supabase project is needed. Explore a fictional athlete's activity, open a day in Timeline and locate its video records in Directory. The [workspace guide](dojo-vault/features/athlete-workspace.md) covers all five screens and keyboard controls.

Use only sample information. Saved edits live in this browser profile under the development origin. In [Settings → Development](https://localhost:3000/app/settings?section=development), empty the history or reset the entire preview. Exit preview returns to the landing page. Production rejects workspace routes.

### HTTPS

`pnpm dev` binds to localhost using [Next.js development HTTPS](https://nextjs.org/docs/app/api-reference/cli/next#using-https-during-development). On first use, Next downloads mkcert and may prompt to install its development CA into the local trust store. Approve only on a development machine you control. Restart the browser if needed. Keep the generated `certificates/` directory and the mkcert CA key private. If setup fails or Next reports an insecure fallback, stop the server and resolve certificate trust before continuing. Never bypass verification.

For an existing trusted local certificate, use `pnpm dev --experimental-https-key certificates/localhost-key.pem --experimental-https-cert certificates/localhost.pem`. Include `--experimental-https-ca` with the local CA PEM path when needed.

If another Next development process holds the project lock, set `DOJO_HTTPS_PREVIEW=1` for the preview process only and use a free port. This isolates its output in `.next-https/`.

In production, terminate TLS at the hosting platform or reverse proxy. Redirect all plaintext requests to HTTPS there and keep the Next origin private. Production responses set [HSTS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security) for one year. It takes effect after the first secure response, so the edge redirect is essential.

| Command | Purpose |
| --- | --- |
| `pnpm install` | Install dependencies from the lockfile |
| `pnpm dev` | Start the Next.js HTTPS development server on localhost |
| `pnpm lint` | Check source and configuration with ESLint |
| `pnpm typecheck` | Generate route types and run strict TypeScript checks |
| `pnpm test` | Run workspace domain tests using Node's TypeScript support |
| `pnpm build` | Produce the production build |
| `pnpm test:production` | Check public pages and production workspace denial on a loopback server after building |
| `pnpm start` | Serve a completed production build behind the TLS endpoint |

## Supabase

To enable the clients, copy [.env.example](.env.example) to `.env.local`. In your Supabase project's Connect dialog, find the HTTPS project URL and publishable key. Setting these values does not enable login. The public pages bypass session refresh.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | The project's API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public client key |

Restart the dev server after changes. Set both values before a production build that uses Supabase. These values are public in the browser. Never put a secret or service-role key in them.

Use `createClient()` from [client.ts](src/lib/supabase/client.ts) in the browser. On the server, await `createClient()` from [server.ts](src/lib/supabase/server.ts) for each request. The [proxy](src/proxy.ts) handles cookie refresh. Protected code must still verify identity and authorize access. See the [Supabase SSR guide](https://supabase.com/docs/guides/auth/server-side/nextjs).

No cloud project, tables, policies or buckets are provisioned by this repository. Put reviewed SQL migrations in [supabase/migrations](supabase/migrations/). Enable Row Level Security on user-owned tables and restrict private Storage objects to authorized users before storing footage.

## Repository map

| Path | Responsibility |
| --- | --- |
| [src/app](src/app/) | App Router, root layout, page, icon and global Tailwind tokens |
| [public/assets](public/assets/) | Original logo in lossless WebP and local provider artwork |
| [src/lib/supabase](src/lib/supabase/) | Browser and server access to Auth, Postgres and Storage |
| [src/features](src/features/) | Landing, authentication and athlete workspace code and styles |
| [src/components/ui](src/components/ui/), [src/hooks](src/hooks/), [src/types](src/types/) | Shared UI, hooks and types as needed |
| [UI_GUIDE.md](UI_GUIDE.md) | Visual system, interaction and accessibility conventions |
| [dojo-vault](dojo-vault/) | Human-readable Markdown memory |

## Continuing development

Start with [AGENTS.md](AGENTS.md), [the index](dojo-vault/_INDEX.md) and [the current task](dojo-vault/CURRENT_TASK.md). Keep all active context in the current task. After verification, move durable knowledge to the relevant indexed document and clear completed work. The vault needs no service or synchronization.
