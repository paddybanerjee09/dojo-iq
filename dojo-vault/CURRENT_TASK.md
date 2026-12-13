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
- Use the original transparent PNG as the source for a lossless WebP and proportional square icon. No matching WebP was found.

## Completed Work

Committed the workflow and strict framework scaffold. Installed and consulted both design skills. Defined the design guide and Tailwind theme.

## Remaining Work

Implement Supabase, import assets, build the page and verify the result. Finalize docs and publish.

## Relevant Files

`AGENTS.md`, `UI_GUIDE.md`, `README.md`, `src/app/`, `src/lib/supabase/`, `public/assets/`, `dojo-vault/`.

## Failed Approaches

Inter variable has no latin.css entry. Use the package index with Unicode ranges. Avoid a generated minimum-age exception by selecting an earlier release.

## Known Issues and Blockers

No project credentials supplied. Only local Supabase checks are in scope.

## Verification Status

Install, initial types and lint passed. Both skills run. PostCSS compiled the theme with both fonts. Checked all 13 colors against the guide.

## Next Action

Commit the theme and implement the credential-optional Supabase clients.
