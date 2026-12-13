# Public introduction

## Purpose

Introduce Dojo IQ to martial artists and explain the planned use of training footage.

## User-Facing Behavior

The root page shows the product name, development status, fighter artwork and “Train with precision.” A visitor can open “How it will work” by pointer or keyboard to read about the intended video review workflow.

## Implementation

The App Router prerenders the page. A native `details` element handles expansion. The layout places the artwork below the heading on phones and portrait screens and alongside it on wider landscape screens.

## Relevant Files

[Page](../../src/app/page.tsx), [layout and metadata](../../src/app/layout.tsx), [global CSS](../../src/app/globals.css), [logo](../../public/assets/logo.webp), [icon](../../src/app/icon.png).

## Data Dependencies

All text and assets are local. No session, external API or database is required.

## Important Constraints

Preserve the fighters' proportions and transparency. Keep the disclosure keyboard accessible and the active focus ring visible. Follow [UI_GUIDE.md](../../UI_GUIDE.md).

## Known Limitations

This is an introduction only. It does not accept footage or produce analysis.

## Related Decisions

[0001 — Initial architecture](../decisions/0001-initial-architecture.md).
