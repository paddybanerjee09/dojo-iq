# Public landing page

## Purpose and behavior

The [root page](../../src/app/page.tsx) introduces the [athlete workspace](athlete-workspace.md) and distinguishes the current training journal from planned movement analysis. It collects no footage.

- Home presents the supplied red and blue fighters and the product description. Visitors can log in or [create an account](authentication-ui.md). Signed-in athletes see Open Workspace in the header, hero and closing section. The footer always links to `/app`. The workspace handles sign-in and first-time setup.
- The secondary action goes to How It Works and the scroll cue goes to About.
- About explains four planned capabilities. A labeled demonstration shows a drawn boxer with a joint overlay. Visitors can toggle it with the checkbox. The illustration contains no measured values, video, model output or athlete data.
- How It Works connects Upload, Organize, Review and Track. The sequence runs horizontally from 64rem and vertically below it.

## Navigation and motion

[Section definitions](../../src/features/landing/sections.ts) supply the header and footer links. Use native `#home`, `#about` and `#how-it-works` fragments. The sticky [navigation](../../src/features/landing/navigation.tsx) tracks section positions and marks the current location. CSS scroll padding reserves the header height.

Below 56rem the menu opens as a disclosure. Tab moves through its links. Escape closes it and returns focus to the toggle. Selecting a section, clicking outside or moving focus out dismisses it. Footer links remain accessible without JavaScript.

[Reveal](../../src/features/landing/reveal.tsx) observes first entry and disconnects. Content is visible by default. Reduced motion removes smooth scrolling, transitions and keyframes. The overlay checkbox works through CSS.

## Content and dependencies

Edit section copy directly in [Hero](../../src/features/landing/hero.tsx), [About](../../src/features/landing/about.tsx) and [Workflow](../../src/features/landing/workflow.tsx). The [pose diagram](../../src/features/landing/pose-figure.tsx) is local SVG. [Footer](../../src/features/landing/footer.tsx) and navigation share the [brand](../../src/components/ui/brand.tsx). Preserve the proportions and transparency of the [original artwork](../../public/assets/logo.webp).

The public page remains available without Supabase configuration. The [server identity check](../../src/lib/supabase/user.ts) supplies a signed-in flag for links. No profile or training records are sent to the landing page. See the [UI guide](../../UI_GUIDE.md), [architecture](../ARCHITECTURE.md) and [decision 0003](../decisions/0003-athlete-accounts.md).
