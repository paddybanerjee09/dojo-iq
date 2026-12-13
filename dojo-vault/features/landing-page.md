# Public landing page

## Purpose and behavior

The [root page](../../src/app/page.tsx) introduces the planned product to martial artists and coaches. It collects no footage and produces no analysis.

- Home presents the supplied red and blue fighters and the product description. Create Account opens the [registration interface](authentication-ui.md). The secondary action goes to How It Works and the scroll cue goes to About.
- About explains four planned capabilities. A labeled demonstration shows a drawn boxer with a joint overlay. Visitors can toggle it with the checkbox. The illustration contains no measured values, video, model output or athlete data.
- How It Works connects Upload, Analyze, Understand and Improve. The sequence runs horizontally from 64rem and vertically below it. A closing account link and the footer complete the page.

## Navigation and motion

[Section definitions](../../src/features/landing/sections.ts) supply the header and footer links. Use native `#home`, `#about` and `#how-it-works` fragments. The sticky [navigation](../../src/features/landing/navigation.tsx) tracks section positions and marks the current location. CSS scroll padding reserves the header height.

Below 56rem the menu opens as a disclosure. Tab moves through its links. Escape closes it and returns focus to the toggle. Selecting a section, clicking outside or moving focus out dismisses it. The footer provides the same destinations without requiring JavaScript. The copyright year is evaluated at prerender.

[Reveal](../../src/features/landing/reveal.tsx) observes first entry and disconnects. Content is visible by default. Reduced motion removes smooth scrolling, transitions and keyframes. The overlay checkbox works through CSS.

## Content and dependencies

Edit section copy directly in [Hero](../../src/features/landing/hero.tsx), [About](../../src/features/landing/about.tsx) and [Workflow](../../src/features/landing/workflow.tsx). The [pose diagram](../../src/features/landing/pose-figure.tsx) is local SVG. [Footer](../../src/features/landing/footer.tsx) and navigation share the [brand](../../src/components/ui/brand.tsx). Preserve the proportions and transparency of the [original artwork](../../public/assets/logo.webp).

No external service, account or environment variable is required. See [UI guide](../../UI_GUIDE.md), [architecture](../ARCHITECTURE.md) and [decision 0001](../decisions/0001-initial-architecture.md).
