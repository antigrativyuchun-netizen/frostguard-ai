# FrostGuard AI

FrostGuard AI is a responsive winter emergency preparedness application for the Hackstead: Winterfest 2026 hackathon.

**Slogan:** Stay warm. Stay aware. Stay safe.

## Features
- Open-Meteo weather and geocoding with cached fallback
- Global GPS, manual-city, and applied-map location synchronization
- Current, hourly, and seven-day weather with timezone and refresh status
- Transparent educational winter risk estimate
- Persistent safety checklist
- Consent-based Leaflet/OpenStreetMap view
- Clearly labeled SOS and community simulations
- Gemini assistant with offline fallback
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
npm run build
npm run test:e2e
```

The Playwright suite uses mocked weather and Gemini responses and captures representative screenshots under `docs/screenshots/`.

Browser projects cover Chromium and WebKit in the current environment. Firefox browser installation was not launchable in this macOS session due to a temporary-profile environment failure.

## Vercel
Import the GitHub repository in Vercel, add server-side Gemini environment variables if desired, and deploy. The app remains usable without a key.

## Credits
- Weather: [Open-Meteo](https://open-meteo.com/)
- Map: [OpenStreetMap](https://www.openstreetmap.org/)
- Icons: Lucide
- Charts: Recharts
- Optional AI: Google Gemini

Educational use only. Not an official warning or emergency service.

## Release status
The public GitHub repository is: https://github.com/antigrativyuchun-netizen/frostguard-ai
The public production URL is: https://frostguard-ai.vercel.app

GitHub Actions is configured and the verified CI run passed.

Public release plan:
1. Create GitHub repository `frostguard-ai` as public with the current active GitHub account.
2. Configure the remote and push the existing `main` branch without rewriting history.
3. Verify GitHub Actions.
4. Import the repository into Vercel and configure server-only Gemini variables only when credentials and abuse protection are available.

The public AI endpoint remains disabled unless `AI_ENDPOINT_ENABLED=true` and server-side credentials are configured.

## Supabase setup
FrostGuard supports optional Supabase Cloud Sync. Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, it remains fully usable in local guest mode.

The migration is in `supabase/migrations/20261207180000_frostguard_core.sql`. Remote project linking and migration require an authenticated Supabase CLI access token. Never commit service-role keys or database passwords.
