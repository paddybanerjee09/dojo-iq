# Start with a single Next.js application and Supabase clients

Date: 2026-12-13

Status: Active

## Context

Dojo IQ needs a small, reproducible foundation under a hackathon deadline. Its public introduction must work without credentials. Athlete data will need per-user controls. The product brief specifies the framework, service provider, visual language and file-based memory.

## Decision

- Use Next.js App Router with strict TypeScript, pnpm and a committed lockfile. Use the Next ESLint presets.
- Use Tailwind v4 with central CSS tokens and locally served Barlow Condensed and Inter.
- Keep the public route static. Use Supabase's SSR library with separate browser and request-scoped server factories, a session refresh proxy and public configuration. Keep SQL migrations in version control.
- Maintain one Markdown working file and a navigable set of permanent documents. Keep the vault independent from the application.

## Rationale

A single application keeps development and builds straightforward. A static entry point avoids a backend dependency for visitors. Packaged fonts keep typography consistent without build-time font downloads from a separate provider. Per-request clients keep users' cookies isolated, while the proxy can persist refreshed cookies when Server Components cannot. Markdown makes the project state directly reviewable in Git.

## Consequences

- Configuration is required when a Supabase client is used. Session refresh does not replace authorization, database Row Level Security or private object policies.
- Next's lint plugins constrain compatible ESLint and TypeScript majors. Recheck their peer ranges together during upgrades.
- Turbopack uses the project root so ancestor lockfiles do not select the workspace. Next's automatic agent instructions and upgrade prompts are disabled to preserve the hand-written contributor workflow. Review dependency updates directly.
- Contributors must maintain the index and promote durable decisions after verification.

## Affected Files

[Package manifest](../../package.json), [Next configuration](../../next.config.ts), [TypeScript](../../tsconfig.json), [ESLint](../../eslint.config.mjs), [global CSS](../../src/app/globals.css), [Supabase clients](../../src/lib/supabase/), [proxy](../../src/proxy.ts), [migrations](../../supabase/migrations/) and [agent workflow](../../AGENTS.md).

## Related Decisions

None.
