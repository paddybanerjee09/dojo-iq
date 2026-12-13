# Athlete workspace

## Purpose and access

The workspace lets an athlete review a fictional training journal and organize video records before backend integration. Start `pnpm dev` and open [Home](https://localhost:3000/app) directly. No credentials are needed. Production returns 404 for workspace routes. Login and signup remain public, inactive screens.

The [layout](../../src/app/app/layout.tsx) shares a [header](../../src/features/workspace/shell.tsx) and [provider](../../src/features/workspace/provider.tsx) across all five routes. The brand returns to Home. Narrow screens use a navigation disclosure. The avatar opens Profile, Settings and Exit preview. Exit returns to the public site and preserves saved changes.

## Home and training history

- [Home](../../src/features/workspace/home/) at `/app` summarizes the athlete, current submission streak, all-time video count, footage, last activity and recent submissions. Analyze Video is disabled. There is no file picker, playback, upload or analysis.
- The heatmap displays the trailing twelve months through local today. Each square represents a day. The legend runs from zero through four or more submissions. Hover or focus for the full date, count and duration. Arrows move by day vertically or week horizontally. Home and End jump to the bounds.
- [Calendar helpers](../../src/features/workspace/dates.ts) convert submission instants using the selected timezone. Each distinct active date counts once. The current streak may end yesterday. A complete missed day resets it. The heatmap's longest streak is calculated separately within its displayed range.
- [Timeline](../../src/features/workspace/timeline/) at `/app/timeline?date=YYYY-MM-DD` normally groups by training date. Heatmap links append `&basis=submission` so delayed submissions appear on their logged day. Switching basis preserves the selected video when possible. The Home shortcut and header remember the last Timeline URL during workspace navigation.
- Selecting a date synchronizes the rail, persistent details, week and month. Drag or scroll the rail. Use arrow keys or Page Up and Page Down on the focusable rail date or monthly calendar. Tab through the current day's markers. Open a record for details or locate it in Directory. Month cells expose lists on hover and focus. Selecting a date also works by touch.
- [Analytics](../../src/features/workspace/timeline/aggregate.ts) always use submission dates. The 7 and 30 day ranges group by day, 90 days by week, and one year or all time by month. Partial intervals are clipped and empty intervals retained. Frequency counts submissions. Duration switches between total footage and mean length per video. Focus a chart and use arrows, Home or End to inspect exact values.

## Directory

[Directory](../../src/features/workspace/directory/) at `/app/directory` browses immediate children in grid or list form. The `folder` parameter selects a folder. A `video` parameter opens an inspection sheet. Search and filters apply across locations. Results include paths. Training preferences can populate the martial art and type filters.

- Use New Folder within any location. Breadcrumbs navigate upward. Open an item's action menu or use right-click. Arrow keys move through entries, F2 renames and Delete requests confirmation.
- Drag a video, selection or folder to another folder or breadcrumb, or choose Move and select a destination. Folder names must be unique among siblings. Cycles and missing destinations are rejected.
- Deleting a folder confirms the number of affected descendants and removes its entire subtree. Checkboxes support bulk video moves and deletion. Undo restores the previous local snapshot while its notification is present.
- Edit name, date, time, martial art, training type, folder, tags and notes in the sheet. Training dates range from 1900 through local today. A timezone change preserves existing civil dates. Duration and submission time are read-only. View in Timeline uses the current training date and video ID.
- Thumbnails are placeholders. All management operations affect metadata only.

## Profile and preferences

[Profile](../../src/features/workspace/profile/) at `/app/profile` supports initials or local illustrations. Only display name and username are required. Edit Profile opens a sheet with validation. Cancelling dirty edits asks for confirmation. Back within the workspace retains an in-memory draft. Only Save changes updates the header and Home.

[Settings](../../src/features/workspace/settings/) at `/app/settings` has a category column or a narrow-screen selector.

- Account shows the fictional profile and unavailable authentication controls.
- Appearance applies density, Directory default view, reduced motion, calendar week start, date format and time format. System reduced motion also takes precedence.
- Training preferences affect suggested metadata, filters, timezone and the initial chart range. Measurement units are saved for future use. No measurements exist.
- Privacy and data reports the serialized JSON size and exports local metadata. Account storage and account deletion are unavailable.
- Development can empty training history while retaining profile and preferences, or restore the entire sample workspace. Both actions require confirmation.

## Persistence and limits

The [deterministic generator](../../src/features/workspace/sample.ts) produces 125 fictional records and 13 folders around the current date. A modified snapshot stays anchored to its saved dates until reset. [Storage](../../src/features/workspace/preview.ts) is local to this browser profile and origin. Use fictional details only. Failed writes keep changes in memory and show a retry action. Invalid saved data falls back to fresh samples with a warning.

There is no sharing, concurrent editing support, production identity or backend persistence. See [architecture](../ARCHITECTURE.md), [decision 0002](../decisions/0002-development-workspace.md) and [verification commands](../../README.md#local-development).
