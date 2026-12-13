# Working on Dojo IQ

## Start every session here

1. Read this file, then [the index](dojo-vault/_INDEX.md), then [CURRENT_TASK.md](dojo-vault/CURRENT_TASK.md) in order.
2. Open only relevant permanent documents from the index. Read [ARCHITECTURE.md](dojo-vault/ARCHITECTURE.md) for architecture work and the matching feature document for feature changes.
3. Inspect Git status, relevant diffs and source code. Preserve user changes and any unfinished task. If suspending work, keep its resumable context in a clearly marked section of CURRENT_TASK.md.
4. Before implementation, record the objective, acceptance criteria, plan and initial decisions there.

Make reasonable decisions autonomously. Build the simplest maintainable solution that works. Prefer explicit code, existing utilities and components, and feature-local organization. Avoid unrelated changes, premature abstractions and new infrastructure. Explain changes to established architecture or design before adopting them.

## Keep memory current

[CURRENT_TASK.md](dojo-vault/CURRENT_TASK.md) is the **only** working memory. Never create parallel plans, logs, temporary decision records, TODOs or handoff files. Use this structure, omitting empty sections.

```md
# Current Task

Status: In Progress
Last Updated: YYYY-MM-DD

## Objective
## Acceptance Criteria
## Current Plan
## Current Decisions
## Completed Work
## Remaining Work
## Relevant Files
## Failed Approaches
## Known Issues and Blockers
## Verification Status
## Next Action
```

Use Idle, In Progress, Blocked or Verification. Update the file as decisions, milestones, failures, blockers, checks or next actions change. Record active decisions there first, including rationale, alternatives and implementation state for consequential choices. Before an interruption, identify uncommitted work, outstanding checks and the exact next step. Prune stale details.

Navigate [dojo-vault/](dojo-vault/) directly using relative links, directory listings and literal text searches. No RAG, semantic search, embeddings, vector stores, graph infrastructure, automated retrieval, ingestion or sync, memory APIs, external services or memory dependencies. Keep permanent documents focused, usually below 200 lines. Never store secrets or private athlete data in memory. Correct documentation against code and verified behavior.

After implementation and verification, promote only durable knowledge.

- [PROJECT_OVERVIEW.md](dojo-vault/PROJECT_OVERVIEW.md) defines users, scope, terminology and direction. Distinguish future capabilities from shipped behavior.
- [ARCHITECTURE.md](dojo-vault/ARCHITECTURE.md) describes the implemented system, data flow and constraints.
- `decisions/` holds finalized, consequential choices. Follow [0001](dojo-vault/decisions/0001-initial-architecture.md) and number records sequentially. Include date, status, context, decision, rationale, consequences, affected files and related decisions.
- `features/` groups implemented behavior by feature. Cover purpose, user experience, implementation, files, data dependencies, constraints, limitations and decisions.
- `research/` holds reusable, sourced findings. Separate established evidence, experiments, assumptions and hypotheses. Label estimates honestly.
- Preserve only historically useful superseded knowledge under `archive/{decisions,features,research}/`. Mark replaced decisions Superseded, link their successors, move the originals, add replacements and reconcile affected documents. Consult archives only for specific historical questions.
- Keep [_INDEX.md](dojo-vault/_INDEX.md) navigational. Update paths and descriptions on every addition, move, rename, archival or deletion. Exclude archived entries.

Remove completed work immediately after verification, independent of remote Git activity. Never archive working memory. Resume suspended work or reset CURRENT_TASK.md exactly to

```md
# Current Task

Status: Idle

No active task.
```

## UI changes

Read [UI_GUIDE.md](UI_GUIDE.md) and inspect components and tokens before changing UI. Consult Impeccable and UI/UX Pro Max when installed. Document missing skills. The project guide takes precedence. Justify new typography, colors, component styles and interactions in CURRENT_TASK.md. Update the guide once changes are established. Verify responsive layout, keyboard access, contrast and motion preferences.

## Privacy and verification

- Keep privileged operations server-side. Never expose a service-role key. Enforce Row Level Security for user data and private, authorized access to training footage and biomechanics. Avoid logging sensitive auth or athlete information.
- Run applicable `pnpm typecheck`, `pnpm lint`, `pnpm build`, tests, visual and interaction checks. Report failures or unavailable checks in working memory and the handoff. Never claim unrun checks passed.

## Git

**Commit in small chunks.** At each coherent milestone verify the change, inspect status and diffs, stage only relevant files including memory updates, then review the staged diff. Use clear messages such as `feat: configure Supabase server client`. Do not bundle a session into one commit.

Stay on the current branch unless directed otherwise. No required PR or merge workflow. Push only when instructed. Never force-push or rewrite shared history without authorization. Never discard user work, change author identity, impersonate contributors, add AI attribution or Co-authored-by trailers, or commit credentials, secrets or build output.
