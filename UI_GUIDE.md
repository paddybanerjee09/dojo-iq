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

**Landing pages.** State the purpose immediately. Pair an assertive headline with an authentic image or the supplied mark. Use asymmetry, open space, full-width divisions and a restrained red accent. Show a primary action only when the destination or operation works.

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

These conventions apply when analysis capabilities exist.

- Show direct observations, estimates, classifications, confidence and unavailable values distinctly. Describe the measurement method or uncertainty where useful. Never present inferred force, speed, power or technique quality as established truth.
- Prefer aligned rows, legible axes, shared scales, concise labels, restrained gridlines and mostly monochrome charts. Keep line styles and red/blue identifiers consistent. Label sessions clearly without implying a competition.
- Avoid arbitrary percentages, false precision, unexplained scores, three-dimensional charts, excessive gauges and unjustified radar plots.
- Keep skeleton strokes thin and high contrast, joint markers distinct and labels readable on light and dark footage. Mark low confidence visibly and omit unsupported connections. Keep the movement visible.
- Offer playback, pause, scrub, step, speed and overlay controls as supported. Allow independent control of joints, skeletons, angles, trajectories and athlete selection where relevant. Never permanently cover the subject with controls or data.

## Brand assets

Use [the supplied fighters](public/assets/logo.webp) with their original proportions, composition, colors and transparency. No added text, filters, effects, gradients or decorative backgrounds on the mark. Center it proportionally on a transparent square for [the icon](src/app/icon.png). Favor authentic training environments, equipment, technique and high-contrast athletic photography for additional imagery.

## Motion and feedback

Use 100–150ms for hover feedback, 150–200ms for standard transitions and 200–250ms for panel movement. Prefer brief opacity or directional changes and smooth progress updates. Respect reduced motion. Keep all motion clear of playback, frame inspection and data reading.

Report actual processing stages. Use indeterminate feedback when progress cannot be measured. Keep loading and error states legible and specific. Never invent a percentage or stage.

## Accessibility and quality

Aim for WCAG 2.2 AA. Use semantic structure, appropriate alternative text, keyboard access, visible and unobscured focus, and generous targets (aim for 44px). Test contrast, zoom, motion preferences and non-color status cues. Verify the rendered page on desktop and mobile.

Reject generic AI dashboards, neon cyberpunk, glass panels, glowing borders, flames, decorative gradients, rainbow charts, bouncing controls, parallax and perpetual animation. Avoid oversized cards, empty badges, sparkles, generic tech art, repetitive slogans, social feeds, gamified scores and fighting-game menus.

Keep colors, type, spacing, radii, durations and focus styling centralized. Extract primitives only for real uses. Update this guide when an intentional visual decision is established.
