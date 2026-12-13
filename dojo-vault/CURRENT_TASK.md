# Current Task

Status: Verification
Last Updated: 2026-12-13

## Objective

Initialize Dojo IQ, install the requested UI skills and publish the foundation to the existing GitHub repository.

## Acceptance Criteria

- Markdown-only memory, agent conventions, design guide and setup instructions.
- Strict Next.js App Router with pnpm, Tailwind, local fonts, ESLint and Supabase client factories.
- Responsive landing page with the original fighters and square icon, usable without credentials.
- Check lint, types, production build, local rendering and assets. Preserve remote history and verify the push.

## Current Plan

Commit the vault, scaffold the app, define design tokens, set up Supabase, import assets, build the page, document and verify. Promote durable findings after verification.

## Current Decisions

- Use a project-local repository tracking GitHub main to isolate this workspace from a parent repository. Done.
- Installed Impeccable and UI/UX Pro Max in Codex. Use the project brief for product and visual direction, with a single guide and vault instead of extra design files.
- Use the requested near-black athletic palette and locally packaged Barlow Condensed and Inter for reliable builds without external font requests.
- Use Next 16 with TypeScript 6 and ESLint 9 for compatibility with the Next ESLint preset. ESLint 10 exceeds the peer range of its React, JSX accessibility and import plugins. Pin pnpm 11 to the available version. Scope Turbopack to this directory because an unrelated lockfile exists above the repository.
- Use separate Supabase SSR factories and a Next.js proxy to forward refreshed cookies and cache headers. Keep the public page independent of Supabase. No auth flow, schema, storage resources, AI or computer vision during initialization.
- Keep AGENTS.md hand-maintained by opting out of Next's auto-inserted agent rules and upgrade instructions. The first dev run modified the file.
- Build a single responsive introduction with a condensed headline, fighter artwork and an expandable explanation of planned analysis. Use native details to avoid client JS and dead actions. Stack artwork and heading on portrait screens to reduce unused tablet space. Add clearance for the focus ring between the summary and explanation.
- Use the original transparent PNG as the source for a lossless WebP and proportional square icon. No matching WebP was found.

## Completed Work

Workflow, tools, theme, Supabase and artwork committed. Landing page, metadata, stable agent configuration and README added locally.

## Remaining Work

Commit the app, configuration and README. Record the verified architecture and feature, check all local links, finalize memory and publish.

## Relevant Files

`AGENTS.md`, `UI_GUIDE.md`, `README.md`, `src/app/`, `src/lib/supabase/`, `public/assets/`, `dojo-vault/`.

## Failed Approaches

The sandboxed dev server listened but HTTP requests timed out. Restart the local-only server with browser access. The standalone Next.js matcher test required AsyncLocalStorage and unstable_doesMiddlewareMatch, then passed.

## Known Issues and Blockers

No project credentials supplied. Only local Supabase checks are in scope.

## Verification Status

Frozen install, lint, strict TypeScript and production build passed. Seven viewport sizes passed the final Chrome checks for layout, keyboard focus, disclosure, artwork and metadata. Impeccable rendered both desktop and phone views. The lossless and icon checks, isolated client setup, matcher and simulated cookie refresh passed. No live Supabase tests.

## Next Action

Record the completed implementation in scoped commits and transfer durable decisions to the vault.
