# Current Task

Status: In Progress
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
- Build a single responsive introduction with a condensed headline, fighter artwork and an expandable explanation of planned analysis. Use native details to avoid client JS and dead actions.
- Use the original transparent PNG as the source for a lossless WebP and proportional square icon. No matching WebP was found.

## Completed Work

Committed the workflow, scaffold and theme. Installed and consulted both design skills. Added separate Supabase clients, a refresh proxy, env template and migration directory. Converted the original artwork and generated a square icon.

## Remaining Work

Commit the verified Supabase and asset milestones separately. Build the page, document it, verify and publish.

## Relevant Files

`AGENTS.md`, `UI_GUIDE.md`, `README.md`, `src/app/`, `src/lib/supabase/`, `public/assets/`, `dojo-vault/`.

## Failed Approaches

The standalone Next.js matcher check needed Node AsyncLocalStorage and unstable_doesMiddlewareMatch. The updated check passed.

## Known Issues and Blockers

No project credentials supplied. Only local Supabase checks are in scope.

## Verification Status

Install, CSS compilation, typecheck and ESLint passed. Checked client construction, missing credentials, static route exclusions, simulated refreshed cookies and cache headers. WebP alpha and visible pixels match the original. Verified both silhouettes and transparent padding in the 192px icon.

## Next Action

Commit the foundation and assets, then implement and test the landing page.
