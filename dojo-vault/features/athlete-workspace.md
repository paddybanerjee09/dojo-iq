# Athlete workspace

## Purpose and access

The workspace lets an athlete upload private training footage, organize sessions and review activity. The [landing page](landing-page.md) links to `/app`. The [layout](../../src/app/app/layout.tsx) requires a verified Supabase user and sends first-time athletes through [profile setup](authentication-ui.md). New accounts start with no folders or videos.

The five routes share a [header](../../src/features/workspace/shell.tsx) and [provider](../../src/features/workspace/provider.tsx). The brand returns to Home. Narrow screens use a navigation disclosure. The avatar opens Profile, Settings and Sign out. Signing out returns to the public site.

## Home and training history

- [Home](../../src/features/workspace/home/) at `/app` summarizes the athlete, current submission streak, all-time video count, footage, last activity and recent submissions. Selecting a recent submission opens its Directory inspector.
- The heatmap displays the trailing twelve months through local today. Each square represents a day. The legend runs from zero through four or more submissions. Hover or focus for the full date, count and duration. Arrows move by day vertically or week horizontally. Home and End jump to the bounds.
- [Calendar helpers](../../src/features/workspace/dates.ts) convert submission instants using the selected timezone. Each distinct active date counts once. The current streak may end yesterday. A complete missed day resets it. The heatmap's longest streak is calculated separately within its displayed range.
- [Timeline](../../src/features/workspace/timeline/) at `/app/timeline?date=YYYY-MM-DD` normally groups by training date. Heatmap links append `&basis=submission` so delayed submissions appear on their logged day. Switching basis preserves the selected video when possible. The Home shortcut and header remember the last Timeline URL during workspace navigation.
- Selecting a date synchronizes the rail, persistent details, week and month. Drag or scroll the rail. Use arrow keys or Page Up and Page Down on the focusable rail date or monthly calendar. Tab through the current day's markers. Open a record for details or locate it in Directory. Month cells expose lists on hover and focus. Selecting a date also works by touch.
- [Analytics](../../src/features/workspace/timeline/aggregate.ts) always use submission dates. The 7 and 30 day ranges group by day, 90 days by week, and one year or all time by month. Partial intervals are clipped and empty intervals retained. Frequency counts submissions. Duration switches between total footage and mean length per video. Focus a chart and use arrows, Home or End to inspect exact values.

## Private footage

- [Upload Video](../../src/features/workspace/directory/upload-button.tsx) opens from Home or Directory. Choose an MP4, MOV or WebM file up to 50 MiB. The browser must be able to read its video metadata. Duration rounds up to whole seconds.
- Confirm the name, training date and time, martial art, training type and folder. The initial folder is the Directory root on Home or the current folder in Directory. Add optional tags and notes.
- The [upload](../../src/features/workspace/upload.ts) writes to the private `training-videos` bucket under `<account UUID>/<video UUID>` and then inserts the record. Renaming a video or moving it between folders leaves the object key unchanged.
- Choose **Load video** in the Directory inspector. The [player](../../src/features/workspace/directory/player.tsx) downloads the full file with the athlete’s session, gives the browser a temporary blob URL for native playback and revokes it on cleanup. Playback depends on browser codec support. Standard uploads keep their original format. The [analysis launcher](video-analysis.md) adds **Analyze Video** to Home. A confirmed analysis saves a silent H.264 copy. Open its local report in Directory or Timeline on the same computer. Changing the video name, training date or folder keeps the original analysis ID and submission date.

## Directory

[Directory](../../src/features/workspace/directory/) at `/app/directory` browses immediate children in grid or list form. The `folder` parameter selects a folder. A `video` parameter opens an inspection sheet. Search and filters apply across locations. Results include paths. Training preferences can populate the martial art and type filters.

- Use New Folder within any location. Breadcrumbs navigate upward. Open an item's action menu or use right-click. Arrow keys move through entries, F2 renames and Delete requests confirmation.
- Drag a video, selection or folder to another folder or breadcrumb, or choose Move and select a destination. Folder names must be unique among siblings. Cycles and missing destinations are rejected.
- Checkboxes support bulk video moves and deletion. Deleting a folder confirms the number of affected descendants and removes its entire subtree, including footage. Deletion is permanent. Use Undo on a move or metadata edit while its notification is visible.
- Edit name, date, time, martial art, training type, folder, tags and notes in the sheet. Training dates range from 1900 through local today. A timezone change preserves existing civil dates. Duration and submission time are read-only. View in Timeline uses the current training date and video ID.

## Profile and preferences

[Profile](../../src/features/workspace/profile/) at `/app/profile` supports initials or local illustrations. Only display name and username are required. Edit Profile opens a sheet with validation. Cancelling dirty edits asks for confirmation. Back within the workspace retains an in-memory draft. Only Save changes updates the header and Home.

[Settings](../../src/features/workspace/settings/) at `/app/settings` has a category column or a narrow-screen selector.

- Account shows the athlete’s identity, email and sign-in method, with links to manage the profile or sign out.
- Appearance applies density, Directory default view, reduced motion, calendar week start, date format and time format. System reduced motion also takes precedence.
- Training preferences affect upload defaults, filters, time zone and the initial chart range.
- Privacy and data exports profile, preferences, folders and video details as JSON. The export excludes footage.

## Persistence and limits

The [server loader](../../src/features/workspace/load.ts) fetches the athlete’s profile and pages through folder and video records without fetching footage. The [database policies](../../supabase/migrations/) restrict rows and Storage operations to their owner. [Writes](../../src/features/workspace/persist.ts) use the signed-in client. Saved changes appear after confirmation. Concurrent changes from another tab may require a reload.

File transfers and database writes are separate operations. Upload failures can leave private files behind if cleanup fails. Deletion removes files before their records. A failed batch can partially complete. Reload before retrying an interrupted operation.

See [architecture](../ARCHITECTURE.md), [decision 0003](../decisions/0003-athlete-accounts.md) and [verification commands](../../README.md#local-development).
