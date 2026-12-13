# Public account screens

## Purpose and behavior

[/login](../../src/app/(auth)/login/page.tsx) and [/signup](../../src/app/(auth)/signup/page.tsx) introduce the planned sign-in options. Visitors can switch screens or return to Home using the brand or Back to Home. Wide screens place the fighters beside the account controls. Small screens prioritize those controls.

Google and Apple buttons are disabled and share a visible, accessible availability notice. The screens accept no input. They make no authentication requests and never imply sign-in succeeded.

## Implementation and data

- The [route group layout](../../src/app/(auth)/layout.tsx) renders the shared brand and return link. [AuthScreen](../../src/features/auth/auth-screen.tsx) owns headings, descriptions and links for both modes.
- [Provider configuration](../../src/features/auth/providers.ts) defines public identifiers, labels, asset paths and presentation states. [ProviderOptions](../../src/features/auth/provider-options.tsx) renders native disabled buttons. Only the unavailable state is used. Loading and error presentations are reserved for future real requests.
- [Scoped styles](../../src/features/auth/auth.module.css) set sizing, breakpoints and interaction feedback. The [Google mark](../../public/assets/google-g.png) comes from [Google Identity branding](https://developers.google.com/identity/branding-guidelines). The [Apple label and mark](../../public/assets/continue-apple.png) use [Apple’s static button artwork](https://developer.apple.com/documentation/signinwithapple/incorporating-sign-in-with-apple-into-other-platforms). Serve both locally.
- These public Server Components require no configuration, session, external services or database. The [proxy](../../src/proxy.ts) excludes both routes from refresh.

## Integration boundary

Future work requires configuring Google and Apple in Supabase Auth, registering the provider and application redirect URLs and connecting the buttons to OAuth 2.0 and OpenID Connect with PKCE where supported. Implement the server callback, session establishment, error handling and sign-out before enabling access. Review the proxy exclusions at that point. Keep provider secrets outside client bundles and the repository.

Authentication does not grant access to training data. Verify identity and authorize protected operations separately. No callback, protected route or database policy is part of these screens.

See [implemented architecture](../ARCHITECTURE.md) and [decision 0001](../decisions/0001-initial-architecture.md).
