# FrostGuard AI

FrostGuard AI is a responsive winter emergency preparedness application built for Hackstead: Winterfest 2026.

**Slogan:** Stay warm. Stay aware. Stay safe.

## What it does

- Live global weather from Open-Meteo, including current, hourly, seven-day, and ten-day forecasts.
- Consent-based browser location, worldwide city search, and map-location selection.
- Provider timestamps, centralized 60-second refreshes while visible and online, rain/snow data, and forecast-based educational advisories.
- Leaflet/OpenStreetMap and optional MapLibre 3D mapping with public facility search and external directions.
- Persistent checklist and personalized Winter Preparedness Plan.
- Weather-aware Safety Guide with optional consent-gated local WebLLM/Qwen2.5 generation.
- Optional Supabase authentication and Cloud Sync with explicit consent.
- Clearly labeled SOS and Community simulations.
- Responsive light/dark interfaces and PWA application-shell support.

FrostGuard is an educational preparedness tool. It is not an official warning service, emergency dispatch system, or guarantee of safety.

## Architecture

- React 19, TypeScript, Vite, React Router, and Tailwind CSS.
- Open-Meteo for geocoding and forecast data.
- Leaflet, OpenStreetMap, Overpass, and optional MapLibre 3D.
- Recharts for deferred weather charts.
- WebLLM with `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` for optional local inference.
- Supabase Auth, Postgres, and Realtime when Cloud Sync is enabled.
- Vitest and Playwright for unit and browser tests.
- Vercel for production hosting and serverless endpoints.

## Local development

```bash
npm ci
npm run dev
```

Production build:

```bash
npm run build
```

The frontend runs with Vite. The optional `/api/assistant` endpoint requires Vercel CLI or a deployed Vercel environment.

## Public environment configuration

Copy `.env.example` to `.env.local` when needed:

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
AI_ENDPOINT_ENABLED=false
```

The `VITE_` values are public client configuration. Never add a Supabase service-role key, database password, or other private credential to a Vite variable or source file. The optional Gemini values are server-only and remain disabled by default.

## Validation

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e -- --project=chromium --project=webkit
npm run build
npm audit --omit=dev
git diff --check
```

The browser suite uses mocked provider responses for deterministic tests. Mocked GPS, weather, facility, database, and notification tests are not evidence of live physical-device or production integration.

## Data and safety

- Weather is supplied by Open-Meteo and may change as the provider updates its model or data.
- Official warning coverage varies; FrostGuard educational advisories are not official alerts.
- Public map listings may be incomplete or outdated.
- Location permission is explicit and precise coordinates are not permanently stored.
- SOS and Community features are simulations and never contact emergency services or people.
- Optional local AI is experimental; weather questions use live provider data and safety questions use predefined guidance.

## Verification status

The current verification ledger is [docs/FINAL_FEATURE_AUDIT.md](./docs/FINAL_FEATURE_AUDIT.md). Physical GPS, real browser notifications, authenticated Supabase CRUD/Realtime/RLS, and a genuine demo recording remain manual or blocked where noted.

The final release commit is `211ef6cf4a80f4175da6ced8523879ffc65653fe`. GitHub Actions run `48724030008` passed, and Vercel served the updated production bundle.

## Links

- Production: https://frostguard-ai.vercel.app
- GitHub: https://github.com/antigrativyuchun-netizen/frostguard-ai
- Hackstead: https://hackstead.devpost.com/
- Submission draft: [docs/DEVPOST_SUBMISSION.md](./docs/DEVPOST_SUBMISSION.md)

## Credits

- Open-Meteo
- OpenStreetMap and Overpass
- MapLibre and Leaflet
- Supabase
- WebLLM and Qwen2.5-0.5B-Instruct
- Recharts and Lucide
- Vitest and Playwright

ChatGPT and GitHub Copilot assisted with planning, implementation, debugging, testing, and documentation. The participant remains responsible for reviewing all generated work and for all personal contribution claims.
