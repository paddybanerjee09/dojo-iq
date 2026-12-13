# Dojo IQ — Visual design system

## Identity

Design for a martial artist studying a training session. Take the editorial hierarchy of a combat sports broadcast, the precision of a sports science laboratory and the discipline of athletic training. Use an original identity. UFC is a reference for hierarchy only. Never reproduce its marks, assets or layouts.

Practice brutalist athletic minimalism. Use a strong grid, rectangular forms, confident alignment, hard contrasts, deliberate empty space and a limited palette. Give the subject, key measurement or finding the strongest visual weight. Let secondary explanations recede. Express controlled aggression through type and composition. Every element must help someone understand the product, inspect movement, navigate sessions or compare performance.

## Color

[globals.css](src/app/globals.css) defines the dark-first Tailwind theme. Use its semantic utilities in components. Keep most surfaces monochrome.

| Token | Value | Role |
| --- | --- | --- |
| `canvas` | `#0D0D0D` | Page background |
| `surface` | `#151515` | Secondary regions |
| `elevated` | `#1C1C1C` | Interactive surfaces |
| `hover` | `#252525` | Hover and selection |
| `border` | `#303030` | Structural rules |
| `primary` | `#F5F5F5` | Main text |
| `secondary` | `#A3A3A3` | Supporting text |
| `muted` | `#858585` | Tertiary text on the canvas |
| `brand-red` | `#E10600` | Primary actions, brand emphasis and red corner |
| `brand-blue` | `#1769FF` | References, pose data, comparisons and blue corner |
| `success` | `#22C55E` | Positive status |
| `warning` | `#F59E0B` | Caution |
| `error` | `#EF4444` | Errors and destructive actions |

Red and blue identify corners. Use separate cues for performance grades. Keep athlete assignments stable across footage, overlays and charts. Pair color with text, a marker shape or a line style. Use the brighter text tokens for small labels. Check contrast against the actual background, especially for muted type, filled actions and focused controls.

## Type and numbers

- Set short editorial headings and important statistics in **Barlow Condensed**, 700–900, with tight leading and neutral to tight tracking. Uppercase suits brief headings and labels.
- Use **Inter** for controls, navigation, explanations and technical detail. Start body copy at 1rem with about 1.5 line height. Keep paragraphs in sentence case. Self-host licensed fonts.
- Align measurements with `tabular-nums`. Place units alongside values and distinguish units from magnitudes. Reserve large type for the information the athlete needs most.
- Formatting samples such as “Knee angle 142°” and “Estimated duration 0.24 s” illustrate typesetting only. Never populate a product screen with invented measurements.

## Layout and density

Use a 4px spacing unit. Use 8–12px within groups, 16–24px between controls or related blocks and larger gaps between regions. Align content to shared columns and use thin rules at meaningful boundaries.

**Landing pages.** Center the original fighters above the italic Barlow Condensed 800 wordmark. Let the artwork set the scale. Use an Inter tagline, balanced description and paired actions. Keep the development status beside the navigation brand. Separate planned analysis capabilities from the current training workflow. Preserve reading order when columns stack. Show Create Account to visitors and Open Workspace to signed-in athletes. Keep Athlete Workspace in the footer for everyone.

**Public grid.** The shared frame caps content at 85rem with fluid gutters. Use one small viewport height for the opening on typical displays. Allow shorter screens to scroll. The sticky header is 5rem tall or 4.25rem below 56rem. Use its variable for the fragment offset. Mark the current location with a moving underline or a short rule in the mobile disclosure. Keep account links together when the footer wraps.

**Account pages.** Give the mark and the task separate regions on wide screens. Stack them below 56rem and switch to a compact horizontal mark on short screens. Keep the return link visible. Use the [account form styles](src/features/auth/auth.module.css) for login, registration and profile setup. Keep left-aligned labels visible above 1rem inputs. Put hints near their fields and errors near the action. Show enabled providers on white with official local artwork. Explain unavailable access in text.

**First sign-in.** Ask for identity and time zone in a single form. Mark optional questions clearly and let athletes expand the training background fields. Keep entered details after validation errors. Start the workspace with empty history, real zero counts and an obvious Upload Video action.

**Athlete workspace.** Keep the public frame, sticky header dimensions and disclosure breakpoint. Center Home, Timeline and Directory in the header. Keep the gear and avatar available on small screens. Use the [workspace controls and spacing](src/app/app/workspace.css) with Inter at 14px for working rows, 12–13px for supporting labels and Barlow Condensed for section headings and key totals. Comfortable and compact density adjust spacing between groups while retaining control sizes.

**Activity and history.** Use green intensity only for submission frequency. Pair it with a mark on active days, an outline for today and a readable day summary. In Timeline, a red diamond marks today. Use the lighter blue derived from brand blue for video dots and chart data, with an underline and tint for the chosen date. Keep the rail and activity matrix scrollable within their own bounds. Stack calendars on narrow screens and use counts with accessible details when titles will not fit.

**Video files.** Place upload, inspection and edit forms in right-side sheets that fill the narrow viewport. Put visibility, formats and the size limit next to the file picker. Use a file icon and duration in listings. Give athletes a Load video action before downloading private footage. Use inline native playback controls. Keep notes and training details readable independently of playback.

**Directory actions.** Use native dialogs for confirmation, return focus on dismissal and offer visible menu alternatives to dragging. State the scope and permanence of a deletion. Offer Undo only for reversible changes. Honor both application and system preferences for reduced motion.

**Analysis screens.** Give footage the largest region. Keep navigation compact, with clear section names, consistent icons and visible current-page indicators. Group playback, timeline and overlay controls around the viewport. Align supporting values and group related measurements in an inspection panel. Let secondary details expand on demand. Keep headings subordinate to the footage.

**Small screens.** Recompose the grid. Collapse secondary navigation, stack inspection panels, keep playback and primary actions within reach, and prevent horizontal page overflow. Check narrow, landscape and zoomed layouts.

## Geometry, controls and navigation

| Element | Radius |
| --- | --- |
| Structural panels | 0px |
| Small controls | 2px |
| Buttons and inputs | 4px |
| Larger interactive elements | Up to 6px |

Distinguish layers by tone, spacing and thin separators. Reserve outlines for boundaries that need them. Use shadows sparingly and pill shapes only to communicate function.

Use solid brand red, high-contrast text and medium or bold action verbs for primary buttons. Use neutral surfaces or outlines for secondary actions. Use quiet text or labeled icon buttons for tertiary actions. Provide accessible names and useful tooltips for icon-only controls.

Define default, hover, active, focus-visible, disabled and applicable loading states. Include cues beyond color. Make navigation predictable, using text and a structural indicator for selection. Keep rankings, schedules and promotion out of the workspace.

## Data and footage

Start analysis with four large, single-choice radio cards and an explicit Continue action. Keep the file picker on the following screen. Red identifies You, blue identifies the other participant and gold outlines equipment. Pair every color with a label. Keep constrained video and overlay dimensions identical. Show estimates with hollow event markers and reviewed events with filled markers. Provide a full-size keyboard and touch alternative in the event list. On phones, keep playback above the selected evidence while scrolling. Keep opt-in interpretation separate from local results.

- Show direct observations, estimates, classifications, confidence and unavailable values distinctly. Describe the measurement method or uncertainty where useful. Never present inferred force, speed, power or technique quality as established truth.
- Prefer aligned rows, legible axes, shared scales, concise labels, restrained gridlines and mostly monochrome charts. Keep line styles and red/blue identifiers consistent. Label sessions clearly without implying a competition.
- Avoid arbitrary percentages, false precision, unexplained scores, three-dimensional charts, excessive gauges and unjustified radar plots.
- Keep skeleton strokes thin and high contrast, joint markers distinct and labels readable on light and dark footage. Mark low confidence visibly and omit unsupported connections. Keep the movement visible.
- Offer playback, pause, scrub, step, speed and overlay controls as supported. Allow independent control of joints, skeletons, angles, trajectories and athlete selection where relevant. Never permanently cover the subject with controls or data.

## Brand assets

Use [the supplied fighters](public/assets/logo.webp) with their original proportions, composition, colors and transparency. No added text, filters, effects, gradients or decorative backgrounds on the mark. Center it proportionally on a transparent square for [the icon](src/app/icon.png). Favor authentic training environments, equipment, technique and high-contrast athletic photography for additional imagery.

Keep peripheral movement lines separate from the mark. Use red on the left and blue on the right. In the illustrative pose diagram, neutral facets show the body, blue segments connect landmarks and white rings mark joints. Label the demo, provide a keyboard-operable overlay switch and omit numerical claims.

## Motion and feedback

Use 100–150ms for hover feedback, 150–200ms for standard transitions and 200–250ms for panel movement. Prefer brief opacity or directional changes and smooth progress updates. Respect reduced motion. Keep all motion clear of playback, frame inspection and data reading.

Public entrances use the shared ease-out curve and a short stagger. Draw the paths once and let the scroll cue settle after two cycles. Reveal section content only on its first entry. Keep the default content visible before enhancement. Under reduced motion, remove transitions, keyframes, delays and smooth scrolling.

Report actual processing stages. Use indeterminate feedback when progress cannot be measured. Keep loading and error states legible and specific. Never invent a percentage or stage.

## Accessibility and quality

Aim for WCAG 2.2 AA. Use semantic structure, appropriate alternative text, keyboard access, visible and unobscured focus, and generous targets (aim for 44px). Test contrast, zoom, motion preferences and non-color status cues. Verify the rendered page on desktop and mobile.

Reject generic AI dashboards, neon cyberpunk, glass panels, glowing borders, flames, decorative gradients, rainbow charts, bouncing controls, parallax and perpetual animation. Avoid oversized cards, empty badges, sparkles, generic tech art, repetitive slogans, social feeds, gamified scores and fighting-game menus.

Keep colors, type, spacing, radii, durations and focus styling centralized. Extract primitives only for real uses. Update this guide when an intentional visual decision is established.
