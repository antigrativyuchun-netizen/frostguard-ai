# FrostGuard AI

FrostGuard AI is a responsive winter emergency preparedness application for the Hackstead: Winterfest 2026 hackathon.

**Slogan:** Stay warm. Stay aware. Stay safe.

## Features
- Open-Meteo weather and geocoding with cached fallback
- Global GPS, manual-city, and applied-map location synchronization
- Current, hourly, and seven-day weather with timezone and refresh status
- Transparent educational winter risk estimate
- Persistent safety checklist and preparedness plan
- Optional Supabase Auth and consent-based account sync
- Leaflet/OpenStreetMap facility map with optional MapLibre 3D mode
- Clearly labeled SOS and community simulations
- Predefined offline safety guide; optional local WebGPU assistant with explicit model-download consent; Gemini is optional
- Searchable safety resource library
- Personalized Winter Preparedness Plan with save, print, and export
- Lazy-loaded map and chart routes
- First-time onboarding and PWA application-shell support

## Local development
```bash
npm install
npm run dev
```
`npm run dev` runs the frontend. The `/api/assistant` endpoint requires Vercel CLI or a deployed Vercel environment.

## Optional AI
The offline Safety Guide uses predefined educational responses and does not require an AI service. The Assistant also offers an optional local WebGPU mode using the Apache-2.0 Qwen2.5 0.5B model. It downloads model files only after the user opts in, requires a compatible browser/device, and may use substantial storage and memory. If unavailable or declined, the predefined guide remains available. This is not an emergency service or a guarantee of safety.

The optional Gemini endpoint is separate from the local model and disabled by default.

## Gemini configuration
Copy `.env.example` to `.env.local` and set server-only variables:

```text
GEMINI_API_KEY=your_server_side_key
GEMINI_MODEL=gemini-2.5-flash
AI_ENDPOINT_ENABLED=false
```

Never use a `VITE_` prefix for private credentials.

To test the serverless endpoint locally, install the Vercel CLI and run `vercel dev`. Enter server-only Gemini values in Vercel project environment settings or a local Vercel environment. Do not paste secrets into source files or chat.

AI endpoint enablement remains disabled by default. The public endpoint should only be enabled after distributed abuse protection is configured.

## Validation
```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e -- --project=chromium --project=webkit
npm run build
npm audit --omit=dev
```

The Playwright suite uses mocked weather, geocoding, and facility responses. Its screenshots under `docs/screenshots/` are local test captures, not production evidence. Current local verification reports 23 unit tests and 32 Chromium/WebKit tests passing; two Supabase-auth cases are skipped when the test environment has no Supabase configuration. Real account, Realtime, RLS, and physical-device tests remain separate manual checks.

Browser projects cover Chromium and WebKit in the current environment. Firefox browser installation was not launchable in this macOS session due to a temporary-profile environment failure.

## Vercel
Import the GitHub repository in Vercel, add server-side Gemini environment variables if desired, and deploy. The app remains usable without a key.

## Credits
- Weather: [Open-Meteo](https://open-meteo.com/)
- Map: [OpenStreetMap](https://www.openstreetmap.org/)
- Icons: Lucide
- Charts: Recharts
- Optional AI: Google Gemini
- Optional local AI: WebLLM with Qwen2.5 0.5B Instruct (Apache-2.0)

Educational use only. Not an official warning or emergency service.

## Release status
- Repository: https://github.com/antigrativyuchun-netizen/frostguard-ai
- Production URL: https://frostguard-ai.vercel.app
- Latest pushed commit checked in this pass: `0b79a1c`; its GitHub Actions run succeeded.
- The production URL returned HTTP 200. The exact deployed commit was not independently confirmed in this pass.
- Current local changes have not been pushed or deployed.

The public AI endpoint remains disabled unless `AI_ENDPOINT_ENABLED=true` and server-side credentials are configured.

## Supabase setup
FrostGuard supports optional Supabase Auth and consent-based Cloud Sync. Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, it remains usable in local guest mode. Live authenticated CRUD, two-user RLS isolation, and two-browser Realtime have not been verified in this pass; see [the final feature audit](./docs/FINAL_FEATURE_AUDIT.md).

The migration is in `supabase/migrations/20261207180000_frostguard_core.sql`. Never commit service-role keys or database passwords.
