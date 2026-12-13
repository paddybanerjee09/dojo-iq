# Accounts and onboarding

## Sign up and log in

[/signup](../../src/app/(auth)/signup/page.tsx) and [/login](../../src/app/(auth)/login/page.tsx) share the [account layout](../../src/app/(auth)/layout.tsx) and [form styles](../../src/features/auth/auth.module.css). The brand and Back to Home return to the public site. Visitors with a verified session go directly to `/app`.

- The [form](../../src/features/auth/auth-form.tsx) accepts an email address and password. Registration requires at least eight characters. [Server actions](../../src/features/auth/actions.ts) call Supabase Auth and redirect to `/app` once a session exists.
- If registration returns no session, the screen directs the athlete to open the confirmation link in the same browser. The [callback](../../src/app/auth/callback/route.ts) exchanges the PKCE code for a session. Missing or invalid codes return to `/login?error=callback`.
- [Provider settings](../../src/features/auth/providers.ts) enable Google and Apple independently. Configure each provider in Supabase before enabling its flag. Keep provider secrets there. Use the local [Google mark](../../public/assets/google-g.png) and [Apple button](../../public/assets/continue-apple.png).
- The callback uses a configured site origin. Development defaults to `https://localhost:3000`. Allow the full `/auth/callback` URL in Supabase. Without a valid origin the app hides OAuth and disables registration. Without a Supabase URL and publishable key, both screens show an availability notice. See [setup](../../README.md#supabase-setup).
- If Supabase returns to the localhost root, the default development server forwards the code to the HTTPS callback. Keep the signup browser open for the PKCE exchange. Athletes who already confirmed their email can sign in with their password to continue.

## First sign-in

The [workspace layout](../../src/app/app/layout.tsx) sends authenticated athletes without a profile to [/onboarding](../../src/app/(auth)/onboarding/page.tsx). Existing profiles return to the workspace. Failed lookups show a retry option.

- The [form](../../src/features/workspace/onboarding/form.tsx) asks for a display name and unique username. It suggests the browser’s time zone and accepts an optional martial art for upload defaults. Athletes can expand Training background to add experience, years, gym and stance.
- [Shared validation](../../src/features/workspace/profile/fields.ts) normalizes usernames to lowercase and permits 2–30 letters, digits or underscores. The [profile action](../../src/features/workspace/onboarding/actions.ts) verifies the current account again and inserts its own profile and preferences. A retry cannot overwrite an existing profile.
- New athletes enter an empty [workspace](athlete-workspace.md). They can edit their details in Profile and Settings. Sign out ends the current browser session and returns to the landing page.

## Access checks

The [proxy](../../src/proxy.ts) refreshes cookies for the landing page, account pages and workspace. [Server identity checks](../../src/lib/supabase/user.ts) use Supabase Auth and exclude anonymous users. PostgreSQL and private Storage policies enforce ownership on each data operation.

See [architecture](../ARCHITECTURE.md) and [decision 0003](../decisions/0003-athlete-accounts.md).
