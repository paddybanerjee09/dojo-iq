# Dojo IQ

Computer vision and biomechanical performance analysis for martial artists.

The public landing page introduces the product. It includes the original fighter artwork and a short explanation of the planned analysis workflow. Supabase clients and session refresh plumbing are in place. There is no sign-in screen, dashboard, footage upload, pose tracking, AI analysis or training history yet.

## Local development

Use Node.js 24 LTS and pnpm 11.25.0 (pinned in [package.json](package.json)). From the repository root, run

```sh
pnpm install
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The public page and build work without environment variables.

| Command | Purpose |
| --- | --- |
| `pnpm install` | Install dependencies from the lockfile |
| `pnpm dev` | Start the Next.js development server |
| `pnpm lint` | Check source and configuration with ESLint |
| `pnpm typecheck` | Generate route types and run strict TypeScript checks |
| `pnpm build` | Produce the production build |
| `pnpm start` | Serve a completed production build |

## Supabase

To enable the clients, copy [.env.example](.env.example) to `.env.local`. In your Supabase project's Connect dialog, find the project URL and publishable key.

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
| [public/assets](public/assets/) | Original logo in lossless WebP |
| [src/lib/supabase](src/lib/supabase/) | Browser and server access to Auth, Postgres and Storage |
| [src/features](src/features/) | Feature-local code as capabilities are added |
| [src/components/ui](src/components/ui/), [src/hooks](src/hooks/), [src/types](src/types/) | Shared UI, hooks and types as needed |
| [UI_GUIDE.md](UI_GUIDE.md) | Visual system, interaction and accessibility conventions |
| [dojo-vault](dojo-vault/) | Human-readable Markdown memory |

## Continuing development

Start with [AGENTS.md](AGENTS.md), [the index](dojo-vault/_INDEX.md) and [the current task](dojo-vault/CURRENT_TASK.md). Keep all active context in the current task. After verification, move durable knowledge to the relevant indexed document and clear completed work. The vault needs no service or synchronization.
