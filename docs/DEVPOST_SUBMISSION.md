# FrostGuard AI — Hackstead: Winterfest Submission Draft

## Project name

FrostGuard AI

## Tagline

Stay warm. Stay aware. Stay safe.

## Elevator pitch

Real-time winter weather intelligence, interactive safety maps, and practical preparedness tools in one responsive application.

## Inspiration

Winter weather can change quickly and preparation information is often spread across several services. FrostGuard brings forecast context, public facility discovery, and practical preparation steps into one calm interface without presenting itself as an official emergency service.

No personal emergency experience is claimed.

## What it does

- Displays current, hourly, seven-day, and ten-day weather from Open-Meteo.
- Supports consent-based browser location, worldwide city search, and map-location selection.
- Shows provider timestamps, rainfall, snowfall, wind, humidity, and centralized 60-second refresh status.
- Separates official warning availability from FrostGuard educational forecast advisories.
- Displays public hospitals, pharmacies, clinics, fire stations, and police stations from OpenStreetMap/Overpass.
- Provides Leaflet 2D mapping and optional MapLibre 3D terrain/building context.
- Offers an interactive checklist with persistence, categories, search, editing, deletion, completion, and progress.
- Generates, saves, prints, and exports a rules-based Winter Preparedness Plan.
- Answers weather questions from actual forecast data and provides a labeled predefined Safety Guide.
- Offers optional consent-gated local WebLLM/Qwen2.5 inference for general guidance.
- Keeps SOS and Community actions clearly labeled as simulations.
- Supports optional Supabase account synchronization with explicit Cloud Sync consent.

## How we built it

FrostGuard uses React 19, TypeScript, Vite, React Router, and Tailwind CSS. Open-Meteo supplies geocoding and forecast data. Leaflet, OpenStreetMap, Overpass, and MapLibre provide mapping and public facility discovery. Recharts provides deferred forecast charts. WebLLM and the Apache-2.0 Qwen2.5 0.5B model provide optional local inference. Supabase supplies optional Auth, Postgres, and Realtime services. Vitest and Playwright cover unit and browser behavior. Vercel hosts the production app and optional serverless endpoints.

The app uses a centralized location/weather context, cached provider responses, a separate advisory engine, lazy-loaded map/chart routes, and explicit user consent for location and model downloads.

## Challenges we ran into

- Keeping exact coordinates, display locality, weather, dashboard, and map state synchronized.
- Filtering geographic official-alert content without inventing warnings.
- Respecting provider limits while preserving a centralized 60-second refresh.
- Keeping large MapLibre, chart, and WebLLM assets out of the initial bundle.
- Handling responsive map layouts and animation transitions without breaking 2D fallback behavior.
- Detecting and rejecting incomplete local-model output instead of displaying truncated text.
- Keeping optional Cloud Sync isolated from guest storage and avoiding false Realtime claims.

## Accomplishments

- Live Open-Meteo city-weather and 60-second production scheduler checks were observed.
- Production routes rendered with current forecast, hourly, ten-day, rain, snow, and provider-time content.
- The public Safety Map rendered 100 facility results and working 2D/3D controls during production checks.
- Automated validation currently passes 38 unit tests and 44 Chromium/WebKit browser tests, with 4 documented skips.
- The production build, typecheck, lint, dependency audit, and diff check pass.
- GitHub Actions run `48724030008` passed for release commit `211ef6cf4a80f4175da6ced8523879ffc65653fe`; Vercel returned HTTP 200 with the updated bundle.
- The app keeps guest mode usable and labels all SOS/community actions as simulations.
- A fresh production Lighthouse run measured 100 Performance on Landing, Overview, and Weather; Accessibility measured 93, 100, and 96 respectively; Best Practices and SEO were 100.
- Production routes and live Open-Meteo/facility APIs were checked, and a 50-case responsive matrix passed.

## What we learned

Technical points supported by the project:

- Provider timestamps and caching must be preserved rather than replaced by local update clocks.
- A stable location model is more reliable than deriving coordinates from display city names.
- Optional heavy features should be lazy-loaded and consent-gated.
- Local models require explicit completion validation, not only a successful generation call.
- Cloud synchronization needs explicit consent, row-level security, and real integration tests.
- Automated tests are useful but do not prove physical GPS, real notifications, or authenticated Realtime.

The participant's personal learning statement must be reviewed and confirmed before submission.

## What's next

- Complete authorized Supabase authentication, CRUD, Realtime, and RLS tests.
- Verify real GPS and browser notifications on physical devices.
- Retest the updated local model in a supported WebGPU browser.
- Add verified official warning feeds for additional regions.
- Continue accessibility and performance improvements without reducing functionality.
- Add a genuine recorded demo and approved hosting URL.

## Built with

React, TypeScript, Vite, React Router, Tailwind CSS, Open-Meteo, Leaflet, MapLibre, OpenStreetMap, Overpass, Recharts, Supabase, WebLLM, Qwen2.5, Vitest, Playwright, Vercel, and PWA APIs.

## AI assistance disclosure

ChatGPT and GitHub Copilot assisted with planning, code changes, debugging, test drafting, validation, and documentation. The participant reviewed the work and remains responsible for the submitted claims and personal contribution statements.

The optional application model is separately credited to Qwen and WebLLM. It is Apache-2.0 licensed, experimental, consent-gated, and not used for weather facts or emergency guarantees. Gemini is optional, server-side, disabled by default, and not required.

## Safety and limitations

- Forecasts are estimates and may change.
- Official warning coverage varies.
- Public facility records may be incomplete or outdated.
- SOS and Community actions are simulations.
- Local generative AI is experimental.
- Physical GPS, real browser notifications, authenticated Supabase CRUD/Realtime/RLS, and the final demo recording remain unverified.
- The app does not dispatch emergency services or guarantee safety.

## Links

- Live app: https://frostguard-ai.vercel.app
- Public source: https://github.com/antigrativyuchun-netizen/frostguard-ai
- Hackstead: https://hackstead.devpost.com/
- Demo video: **Not yet available. Do not submit a fabricated URL.**
- Submission checklist: [SUBMISSION_CHECKLIST.md](./SUBMISSION_CHECKLIST.md)

## Submission review

Do not submit until the participant confirms:

- Eligibility and team information.
- Personal contribution and learning statements.
- The final project title and description.
- The approved demo-video URL.
- The selected screenshots and thumbnail.
- All unresolved limitations.

The final Submit action must be performed manually.
