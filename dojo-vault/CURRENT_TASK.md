# Current Task

Status: Verification
Last Updated: 2026-12-13

## Objective
Resolve the empty localhost response after email confirmation and keep the verified athlete login path available.

## Acceptance Criteria
- A local confirmation can reach the existing secure callback or a useful login recovery path.
- Keep session verification, private routes and the established HTTPS development origin. Never log or reuse a real confirmation code.
- Verify local transport, callback handling and access checks without sending test email.

## Current Plan
1. Verify transport and hosted redirect behavior. Check whether the dashboard can correct the redirect configuration.
2. Handle the localhost fallback with the smallest scoped change, exercise the flow with synthetic data, and document the resolution.

## Current Decisions
Prefer exact HTTPS redirects to the existing PKCE handler. If the hosted site sends users to the root, accept only the expected confirmation parameter and keep all destinations fixed.

Supabase logs show the HTTP localhost fallback. A Next route alone cannot respond to plaintext on the TLS listener. Keep the existing HTTPS origin and add a local development listener that forwards encrypted traffic unchanged to Next and redirects plain GET requests to HTTPS. Restrict the plaintext return to known paths and the single PKCE code. Preserve direct Next startup for custom ports. Production stays on the existing hosting edge. Filter callback URLs from request logging.

## Completed Work
Implemented the default localhost listener and the HTTPS root callback redirect. Restarted only the Dojo IQ HTTPS preview. Next still terminates TLS and WebSockets. The production server uses its normal entry point.

## Known Issues and Blockers
The Supabase connector does not expose URL settings, local CLI management access is unavailable and Computer Use was denied access to Edge. Do not weaken email confirmation or use an account key to work around this.

## Verification Status
Before the change HTTPS returned 200 and HTTP closed the socket. The new listener test, scoped ESLint and typecheck passed. On the running demo the same synthetic code now reaches the exact HTTPS callback from both HTTP and HTTPS. Both responses strip unrelated parameters and disable caching. The landing page, signup and login returned 200 and anonymous workspace entry redirected to login.

## Next Action
All 33 tests, full lint, typecheck, production build and production access checks passed. The development logs contained no synthetic confirmation code. Finish the isolated callback exchange check and reconcile the setup and troubleshooting guides.
