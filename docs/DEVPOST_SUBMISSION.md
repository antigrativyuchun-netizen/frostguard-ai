# FrostGuard AI — Devpost Submission Draft

## Project name
FrostGuard AI

## Elevator pitch
FrostGuard AI helps people prepare for winter conditions with current weather context, an educational risk estimate, practical checklists, public facility mapping, and transparent offline guidance.

## Inspiration
Winter emergencies can escalate quickly. We wanted to make preparedness calmer and more accessible without pretending to replace official warnings, emergency services, or local expertise.

## What it does
- Displays current and forecast weather from Open-Meteo for a selected city.
- Provides a transparent educational winter-risk estimate.
- Offers preparedness plans, persistent checklist progress, and safety resources.
- Displays nearby public facilities from OpenStreetMap/Overpass with category filters, map markers, result cards, and external directions.
- Provides predefined offline educational responses, plus an optional WebGPU-based local model that requires explicit user consent before downloading. Local generation is device-dependent; the predefined guide remains available when unsupported.
- Labels SOS and Community features as simulations; they do not contact people or emergency services.
- Keeps guest use available. Supabase account and cloud features are optional.

## How it was built
React, TypeScript, Vite, React Router, Supabase Auth/Postgres/Realtime, Vercel Functions, Leaflet/OpenStreetMap, optional MapLibre 3D mapping, Open-Meteo, WebLLM/Qwen2.5 0.5B Instruct (Apache-2.0), Vitest, and Playwright. Gemini is a separate optional integration and is not required for the predefined offline guide or local model.

## Supabase architecture
The browser uses the public Supabase publishable key with persistent Auth sessions. Cloud Sync is off until the signed-in user explicitly opts in. Local app storage is namespaced by user, and guest data is copied into an account only after consent. User-owned records are protected by row-level security policies. The client hydrates and synchronizes preferences, checklist items, plans/items, notifications, and private SOS/Community simulation records; it subscribes to PostgreSQL Changes for updates. No service-role key is shipped to the browser.

**Verification disclosure:** the migration and unauthenticated REST connectivity were previously verified. The current local implementation passes its unit/browser/build checks, but real authenticated CRUD, persistence across sign-out/restart, two-account RLS isolation, and two-browser Realtime have not been verified because dedicated authorized test accounts were not available. Concurrent-edit conflict resolution and offline reconnection semantics also need live integration tests; do not claim these behaviors are proven.

## Challenges
Public facility services can be slow or rate-limited, and public map data is not an authoritative directory. Location requires explicit consent. Cross-device cloud behavior must be tested with authorized accounts, not inferred from a local UI state.

## Accomplishments
- Earlier production verification reported a Safety Map search with up to 100 bounded facility results and markers in Tashkent, plus current Tashkent weather. These were not re-tested against production during this local change set.
- Latest known production Lighthouse report is Performance 92, Accessibility 94, Best Practices 100, SEO 92; it predates the current local changes and must not be presented as a fresh score.
- Latest pushed commit checked in this pass: `0b79a1c`; its GitHub Actions run succeeded. The production URL returned HTTP 200, but its exact deployed commit was not independently confirmed.
- Current local automated checks: lint and typecheck passed; 23 unit tests and 32 Chromium/WebKit tests passed; 2 auth tests were skipped without test Supabase configuration; build passed; production dependency audit reported zero vulnerabilities. The browser suite mocks weather, geocoding, and facility data.

## Limitations
- Public facility names and data may be incomplete or outdated. Facility availability, shelter status, and route safety are not validated.
- Weather and mapping depend on third-party network/service availability.
- Optional MapLibre 3D terrain/building mode is implemented locally but has not been verified in a production browser.
- The consent-gated local model has not been downloaded or verified on a compatible physical device; do not present local generation as verified.
- Physical GPS has not been tested on a device in this verification pass.
- Authenticated database CRUD, two-user RLS isolation, and cross-browser Realtime still require manual testing with dedicated accounts.
- Lighthouse has not been re-measured for the current local work. The build warns about the lazy 3D map and the consent-gated WebLLM chunks; these remain deferred until those features are opened.
- Gemini is optional and live AI is not required; offline guide responses are predefined educational content.
- SOS and Community remain local simulations.

## Technology stack
React, TypeScript, Vite, Supabase, Vercel, Leaflet, OpenStreetMap, Open-Meteo, Vitest, and Playwright.

## AI assistance disclosure
ChatGPT and GitHub Copilot were used as development assistants for planning, code changes, debugging, test execution, and documentation. No unverified participant contributions are claimed.

## Links
- GitHub: https://github.com/antigrativyuchun-netizen/frostguard-ai
- Production: https://frostguard-ai.vercel.app
- Demo video: not yet recorded; see [the script](./DEMO_SCRIPT.md), [subtitles](./DEMO_SUBTITLES.srt), and [recording instructions](./DEMO_RECORDING_GUIDE.md).
- Screenshot note: images in `docs/screenshots/` are local Playwright captures with mocked services, not live-production evidence.

Do not submit this draft until the remaining verification and demo recording are reviewed.
