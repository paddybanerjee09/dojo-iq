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
- Install the missing Impeccable and UI/UX Pro Max skills in Codex at the user's request.
- Keep the public page independent of Supabase. No auth flow, schema, storage resources, AI or computer vision during initialization.
- Use the original transparent PNG as the source for a lossless WebP and proportional square icon. No matching WebP was found.

## Completed Work

Inspected the empty workspace, fetched the existing README and history, and established the vault and agent conventions.

## Remaining Work

Verify skill installation. Implement and check the app, document it, finalize memory and publish.

## Relevant Files

`AGENTS.md`, `UI_GUIDE.md`, `README.md`, `src/app/`, `src/lib/supabase/`, `public/assets/`, `dojo-vault/`.

## Known Issues and Blockers

No project credentials supplied. Only local Supabase checks are in scope.

## Verification Status

Confirmed the repository root, origin and clean starting tree. Review the initial docs for the first commit.

## Next Action

Scaffold the strict App Router project with pnpm.
