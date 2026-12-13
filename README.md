# Dojo IQ

Computer vision and biomechanical performance analysis for martial artists.

The [landing page](dojo-vault/features/landing-page.md) leads to [account creation](dojo-vault/features/authentication-ui.md) and the [athlete workspace](dojo-vault/features/athlete-workspace.md). Athletes can upload, organize and review private footage. The [local analysis release](dojo-vault/features/video-analysis.md) adds pose tracking, time-linked estimates and optional interpretation.

## Local development

Use Node.js 24 LTS and pnpm 11.25.0 (pinned in [package.json](package.json)). From the repository root, run

```sh
pnpm install
pnpm dev
```

Open the [landing page](https://localhost:3000), [Log In](https://localhost:3000/login) or [Create Account](https://localhost:3000/signup). Public pages and the build work without environment variables.

### Athlete workspace

[Create an account](https://localhost:3000/signup) or [open the workspace](https://localhost:3000/app). Complete the profile questions on first sign-in. Training history starts empty. Upload an MP4, MOV or WebM clip up to 50 MiB. The browser must support its codec. Open a video in Directory and select Load video for private playback.

## Local video analysis

On Windows, configure the existing Supabase workspace as described below. Install Node, pnpm and [uv](https://docs.astral.sh/uv/). Run these once from the repository root in PowerShell.

```powershell
pnpm install --frozen-lockfile
powershell -NoProfile -ExecutionPolicy Bypass -File .\worker\setup.ps1
```

Stop any other Dojo server on ports 3000 or 3443. Start the web app and worker together.

```powershell
pnpm analysis:dev
```

Open [Home](https://localhost:3000/app), sign in and choose **Analyze Video**. Use Ctrl+C in the launcher to stop both services. The standard `pnpm dev` remains available for web-only development. Production excludes the analysis flow.

The launcher checks the worker before opening Next.js. Allow time for the initial ONNX driver compilation. Port 8765 must be free on IPv4 loopback. Use `DOJO_WORKER_PORT` to select a different free port. This configuration targets Windows x64, Python 3.13 and DirectML adapter 1 on the development laptop. For a different GPU try `$env:DOJO_VISION_DEVICE="0"`. For CPU set it to `"cpu"` before starting. For missing weights or incompatible libraries rerun setup. Plan for several GB of free space for dependencies and local videos. The tested laptop has 16 GB RAM and a 6 GB RTX 3050.

Choose a single-track MP4, MOV or WebM up to 1 GiB and 10 min, 1–120 fps and 4096×2160 in either orientation. The selected range must be at least half a second. Use square pixels, cardinal rotation and a supported decoder. If playback preparation fails, export a shorter H.264 MP4. Scrub to a clear frame and check identity in the preview. Add new anchors near ambiguity or after camera cuts. Interrupted jobs can be reopened from Directory and retried.

The full original, local proxy and analysis stay in the Windows account's local app data until deletion. Confirming a submission saves a silent, downscaled proxy and details to the existing private Supabase library. Use **Delete** in Directory to remove a session. Run the local launcher again after deleting elsewhere to reconcile files. For optional interpretation only, set `OPENAI_API_KEY` and optionally `OPENAI_ANALYSIS_MODEL` in `.env.local` and restart. Each external request requires consent and can incur API charges. The local report works without a key. See [privacy and recovery](dojo-vault/features/video-analysis.md) and [measured limitations](dojo-vault/research/analysis-baseline.md).

```powershell
.\worker\.venv\Scripts\python.exe worker\smoke.py --health
.\worker\.venv\Scripts\python.exe worker\smoke.py --fixture
.\worker\.venv\Scripts\python.exe -m pytest worker -q
```

The smoke fixture downloads a checksum-verified public clip. The optional real service test uses `DOJO_TEST_BAG` pointing to the licensed 960×540 bag fixture described in the reference checks. The other Python tests need no footage.

### HTTPS

`pnpm dev` binds to localhost using [Next.js development HTTPS](https://nextjs.org/docs/app/api-reference/cli/next#using-https-during-development). On first use, Next downloads mkcert and may prompt to install its development CA into the local trust store. Approve only on a development machine you control. Restart the browser if needed. Keep the generated `certificates/` directory and the mkcert CA key private. If setup fails or Next reports an insecure fallback, stop the server and resolve certificate trust before continuing. Never bypass verification.

Open **https://localhost:3000** even when Next prints its internal port 3443. The [development launcher](scripts/dev.mjs) reserves both ports. It passes encrypted connections directly to Next and sends plain HTTP confirmation links to the HTTPS callback. Supplying `--port` or `PORT` runs Next directly and requires an exact matching site URL and callback in Supabase.

For an existing trusted local certificate, use `pnpm dev --experimental-https-key certificates/localhost-key.pem --experimental-https-cert certificates/localhost.pem`. Include `--experimental-https-ca` with the local CA PEM path when needed.

If another Next development process holds the project lock, set `DOJO_HTTPS_PREVIEW=1` for the preview process only and use a free port. This isolates its output in `.next-https/`.

In production, terminate TLS at the hosting platform or reverse proxy. Redirect all plaintext requests to HTTPS there and keep the Next origin private. Production responses set [HSTS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security) for one year. It takes effect after the first secure response, so the edge redirect is essential.

| Command | Purpose |
| --- | --- |
| `pnpm install` | Install dependencies from the lockfile |
| `pnpm analysis:dev` | Start local CV, authenticated report access and the HTTPS web app |
| `pnpm dev` | Start the Next.js HTTPS development server on localhost |
| `pnpm lint` | Check source and configuration with ESLint |
| `pnpm typecheck` | Generate route types and run strict TypeScript checks |
| `pnpm test` | Run domain, onboarding, upload and PostgreSQL isolation tests locally |
| `pnpm build` | Produce the production build |
| `pnpm test:production` | Check public links and signed-out redirects on a loopback server after building |
| `pnpm start` | Serve a completed production build behind the TLS endpoint |

## Supabase setup

1. For a new project, apply the reviewed [SQL migrations](supabase/migrations/) in timestamp order using the Supabase CLI. A project that already has both versions in its migration history requires no reapplication.
2. Copy [.env.example](.env.example) to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project’s Connect dialog. Use only its publishable key. Keep local settings out of Git.
3. Set `NEXT_PUBLIC_SITE_URL` to the exact app origin. Use `https://localhost:3000` for local HTTPS. Configure the site URL and include `https://localhost:3000/auth/callback` in Supabase Auth’s [redirect allowlist](https://supabase.com/docs/guides/auth/redirect-urls). Add the equivalent HTTPS callback for each deployment.
4. Enable email/password signups. With email confirmation enabled, open the default confirmation link in the browser that signed up. If the email was confirmed but the browser lost the session or the link was already used, [log in with the original password](https://localhost:3000/login) to resume onboarding.
5. Google and Apple are optional. Configure each provider’s credentials in Supabase Auth before setting its corresponding enable flag. Restart development or rebuild after changing environment variables.

The [proxy](src/proxy.ts) refreshes sessions. Server layouts verify identity. PostgreSQL RLS and private Storage policies enforce ownership. [Architecture](dojo-vault/ARCHITECTURE.md) describes the schema and upload lifecycle. Authentication stays unavailable when configuration is missing.

## Repository map

| Path | Responsibility |
| --- | --- |
| [src/app](src/app/) | App Router, root layout, page, icon and global Tailwind tokens |
| [public/assets](public/assets/) | Original logo in lossless WebP and local provider artwork |
| [src/lib/supabase](src/lib/supabase/) | Browser and server access to Auth, Postgres and Storage |
| [src/features](src/features/) | Landing, authentication and athlete workspace code and styles |
| [src/components/ui](src/components/ui/), [src/hooks](src/hooks/), [src/types](src/types/) | Shared UI, hooks and types as needed |
| [UI_GUIDE.md](UI_GUIDE.md) | Visual system, interaction and accessibility conventions |
| [dojo-vault](dojo-vault/) | Human-readable Markdown memory |

## Continuing development

Start with [AGENTS.md](AGENTS.md), [the index](dojo-vault/_INDEX.md) and [the current task](dojo-vault/CURRENT_TASK.md). Keep all active context in the current task. After verification, move durable knowledge to the relevant indexed document and clear completed work. The vault needs no service or synchronization.
