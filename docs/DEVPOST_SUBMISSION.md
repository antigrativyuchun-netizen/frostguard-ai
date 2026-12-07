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
- Provides predefined offline educational responses.
- Labels SOS and Community features as simulations; they do not contact people or emergency services.
- Keeps guest use available. Supabase account and cloud features are optional.

## How it was built
React, TypeScript, Vite, React Router, Supabase Auth/Postgres/Realtime, Vercel Functions, Leaflet/OpenStreetMap, Open-Meteo, Vitest, and Playwright. Gemini is an optional integration and is not required for the offline guide.

## Supabase architecture
The browser uses the public Supabase publishable key with persistent Auth sessions. User-owned records are protected by row-level security policies. PostgreSQL Changes channels are used for supported Realtime updates. The migration includes preferences, checklists, preparedness plans/items, notifications, and private SOS/Community simulation records. Never ship a service-role key to the browser.

**Verification disclosure:** the migration and unauthenticated REST connectivity were previously verified. Real authenticated CRUD, two-account RLS isolation, and two-browser Realtime have not yet been verified because dedicated authorized test accounts were not available. Current notifications are in-memory UI state, and some cloud history paths are upload-only; do not claim complete cloud CRUD for these records.

## Challenges
Public facility services can be slow or rate-limited, and public map data is not an authoritative directory. Location requires explicit consent. Cross-device cloud behavior must be tested with authorized accounts, not inferred from a local UI state.

## Accomplishments
- Production Safety Map search rendered 100 bounded facility cards and map markers in Tashkent; a selected facility exposed details and directions.
- Current Tashkent weather rendered on the production dashboard.
- Latest measured production Lighthouse scores: Performance 98, Accessibility 94, Best Practices 100, SEO 92.
- The latest deployed commit `d1bdd63` passed GitHub Actions.
- Latest automated checks: 12 unit tests passed; 26 Chromium/WebKit browser tests passed and 2 auth UI cases were skipped because test Supabase credentials are not configured. Typecheck and production build passed; runtime dependency audit found zero vulnerabilities.

## Limitations
- Public facility names and data may be incomplete or outdated. Facility availability, shelter status, and route safety are not validated.
- Weather and mapping depend on third-party network/service availability.
- Physical GPS has not been tested on a device in this verification pass.
- Authenticated database CRUD, two-user RLS isolation, and cross-browser Realtime still require manual testing with dedicated accounts.
- Gemini is optional and live AI is not required; offline guide responses are predefined educational content.
- SOS and Community remain local simulations.

## Technology stack
React, TypeScript, Vite, Supabase, Vercel, Leaflet, OpenStreetMap, Open-Meteo, Vitest, and Playwright.

## AI assistance disclosure
ChatGPT and GitHub Copilot were used as development assistants for planning, code changes, debugging, test execution, and documentation. No unverified participant contributions are claimed.

## Links
- GitHub: https://github.com/antigrativyuchun-netizen/frostguard-ai
- Production: https://frostguard-ai.vercel.app
- Demo video: not yet recorded; add the reviewed video URL here before submission.

Do not submit this draft until the remaining verification and demo recording are reviewed.
