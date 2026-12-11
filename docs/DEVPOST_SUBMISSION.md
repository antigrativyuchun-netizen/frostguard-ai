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
- Offers preparedness plans, checklists, and safety resources.
- Displays public facility results from OpenStreetMap/Overpass as cards and map markers, with category filters, 2D/3D views, and external directions.
- Provides predefined offline educational guidance and weather-aware answers based on forecast data. Optional WebGPU local-model generation requires explicit consent to download and remains device-dependent.
- Labels SOS and Community features as simulations; they do not contact people or emergency services.
- Keeps guest use available. Supabase account and cloud features are optional.

## How it was built
React, TypeScript, Vite, React Router, Supabase Auth/Postgres/Realtime, Vercel Functions, Leaflet/OpenStreetMap, optional MapLibre 3D mapping, Open-Meteo, WebLLM/Qwen2.5 0.5B Instruct (Apache-2.0), Vitest, and Playwright. Gemini is not required for the Offline Safety Guide or weather-aware responses.

## Supabase architecture
The browser uses the public Supabase key with persistent Auth sessions. Cloud Sync is off until the signed-in user explicitly opts in. Local app storage is namespaced by user, and guest data is copied into an account only after consent. User-owned records are protected by row-level security policies. The client implements synchronization for preferences, checklist items, plans/items, notifications, and private SOS/Community simulation records, plus PostgreSQL Changes subscriptions. No service-role key is shipped to the browser.

**Verification disclosure:** the current local implementation passes its unit/browser/build checks, but real authenticated CRUD, persistence across sign-out/restart, two-account RLS isolation, and two-browser Realtime have not been verified with dedicated authorized accounts. Offline reconnection and concurrent-edit conflict handling also remain unverified. Do not present these as proven.

## Challenges
Public facility services can be slow or rate-limited, and public map data is not an authoritative directory. Location requires explicit consent. Cross-device cloud behavior must be tested with authorized accounts, not inferred from a local UI state. Map style data may vary in terrain/building coverage.

## Accomplishments
- Production Safety Map verified with 100 public facility results and a rendered MapLibre 3D view; the Leaflet-to-3D transition was tested in Chromium/WebKit and verified in production without browser page errors.
- Production Overview, Weather, Map, Checklist, Settings, and Assistant were opened and captured. Tashkent weather was displayed with a provider timestamp and refresh countdown; the assistant displayed a weather-aware answer with an explicit non-alert disclaimer.
- The previous Phase 19 source baseline was commit `84c3025` and passed GitHub Actions CI run `48124096648`; later Phase 19 documentation-only updates are on `main`. Phase 20 commit `93879b8747a09bb545fd444f5e119cf107ece61a` was pushed to `main`, and GitHub Actions run `48292827695` passed. Vercel served the new fallback strings in its production bundle, but the exact deployment source SHA was not independently exposed.
- Phase 20 local checks: 38 unit tests passed; Chromium/WebKit E2E passed 44 tests with 4 skips (two Supabase auth/config cases and WebKit geolocation/mock-clock cases); typecheck and production build passed; lint passed with 29 existing React/React Hooks warnings; `npm audit --omit=dev` found 0 vulnerabilities; `git diff --check` passed. Build still reports existing large optional chunks. Provider data in E2E tests is mocked.
- Final sequential Phase 18 Lighthouse measurements on production were Landing **99 Performance / 93 Accessibility**, Overview **93 / 100**, and Weather **99 / 96**; Best Practices and SEO were 100 on all three. FCP/LCP were 1.3 s on Landing and 0.9 s on Overview/Weather; TBT was 0–10 ms and CLS was 0. Scores vary by run and network conditions.
- A production browser check on 2026-12-09 selected London and showed live Open-Meteo conditions with a provider timestamp, hourly forecast, ten-day outlook, rain/snow fields, and a refresh countdown. A direct Open-Meteo request also returned current, hourly, and ten-day data. This verifies city selection, not physical GPS.
- After explicit consent, the optional Qwen2.5 0.5B model downloaded and initialized in the production browser using WebGPU. A general prompt returned generated text, but the answer exceeded the requested number of steps, included a dubious detail, and ended mid-sentence. Treat local generation as experimental, not safety advice. A separate London weather question made live Open-Meteo geocoding and forecast requests and returned a provider timestamp; weather questions use the data path rather than local generation.
- The production Safety Map returned 100 public OpenStreetMap/Overpass facilities in London; browser inspection found rendered Leaflet markers and facility cards. Public listings and directions are not authoritative or guaranteed.
- A live scheduler recheck was not conclusive: the integrated browser reported `document.visibilityState === "hidden"`, so no interval fetch occurred during the observation window. The existing mock test does not prove two real, scheduled requests.
- The official Supabase Dashboard loaded but remained at its sign-in form in the integrated browser. The user reports two dedicated test users are ready, but this session could not independently verify them or any authenticated CRUD, persistence, two-user RLS isolation, or two-browser Realtime. This session created no test users or remote records.
- Live Open-Meteo verification covered Urgut and 11 additional global locations. Urgut used `39.40246,67.25138`, elevation `1001 m`, timezone `Asia/Samarkand`, and returned `5.0°C`, clear code `0`, and no rain/snow at the checked time. Provider values are not altered to match other providers.
- The deployed Uzhydromet proxy verified geographic filtering: Urgut/Samarkand returned only Samarkand-area entries and Tashkent returned only Tashkent-area entries. Official warning availability changes with the upstream feed and must be rechecked at runtime.
- Phase 17 removed hardcoded first-visit location assumptions, added consent-gated GPS/weather synchronization, accessible keyboard city search, deferred WeatherCharts loading, and mobile-safe weather/rain/snow presentation.
- Phase 18 verified exact mocked GPS coordinates, centralized 60-second scheduler behavior, browser notification states, and WebGPU adapter availability. Physical GPS, real notification permission, and Supabase authorized-account verification remain manual blockers.
- Phase 20 supersedes the earlier inconclusive scheduler check: a visible online production session observed two actual Open-Meteo forecast requests exactly 60 seconds apart (`11:22:28Z`, `11:23:28Z`), followed by an HTTP 200 response. The provider timestamp remained `11:15` while the app's local check time advanced; current `11.2°C`, WMO 51 drizzle, `0.05 mm` rain, and `0 cm` snow reflected the provider response. This used a manually selected London location, not device GPS.
- Phase 20 production routing loaded 100 public London facility results and showed the default checklist task “Prepare warm clothing.” These read-only route checks do not prove physical GPS or cloud functionality.
- Phase 20 local-AI code now requests shorter, more focused responses and rejects token-limit/interrupted/incomplete generations in favor of a labeled predefined Safety Guide. Known safety-instruction categories use that static guidance instead of the generative model; weather questions remain data-backed. The changed generation path is implemented and unit-tested, but has not yet been live-retested with WebGPU.
- Phase 18 removed the external font chain and eager route animation dependency. Sequential Lighthouse results were Overview 90 Performance/100 Accessibility, Weather 87/96, and Landing 69/93; scores vary with network conditions and are not guaranteed.
- Final font-removed production Lighthouse: Landing 99 Performance/93 Accessibility, Overview 93/100, and Weather 99/96. Best Practices 100 and SEO 100 on each route. LCP was 1.3 s for Landing and 0.9 s for Overview/Weather in the final sequential runs.
- Fresh Phase 17 Lighthouse: Landing 92, Overview 92, Weather 92 Performance. Weather improved from the earlier 72/LCP 5.4 s to 92/LCP 2.5 s. Accessibility measured 86 on Landing, 89 on Overview, and 90 on Weather; all routes measured 100 Best Practices.

## Limitations
- Public facility names and data may be incomplete or outdated. Facility availability, shelter status, and route safety are not validated.
- Weather and mapping depend on third-party network/service availability.
- Physical GPS has not been tested on a device.
- Authenticated database CRUD, two-user RLS isolation, and cross-browser Realtime require testing with dedicated accounts.
- Public map styles can emit non-fatal missing-symbol and tile/style 404 warnings; map rendering and facility selection were verified, but complete provider-style coverage is not guaranteed.
- Optional local-model initialization and one inference were tested after consent in a WebGPU browser. The generated general answer was incomplete and low quality, so the predefined Offline Safety Guide remains the dependable fallback. The Qwen2.5 0.5B model repository is 277,996,288 bytes (about 278 MB / 265 MiB), before any additional browser runtime/cache storage.
- The Phase 20 local response guards and safety-question routing are covered by automated tests, but need a live post-deployment WebGPU retest. No additional model files were downloaded.
- Large optional 3D/WebLLM/chart chunks remain disclosed; final sequential Lighthouse Performance scores were 99 on Landing, 93 on Overview, and 99 on Weather.
- SOS and Community are local simulations.

## Technology stack
React, TypeScript, Vite, Supabase, Vercel, Leaflet, MapLibre, OpenStreetMap, Open-Meteo, Vitest, and Playwright.

## AI assistance disclosure
ChatGPT and GitHub Copilot were used as development assistants for planning, code changes, debugging, test execution, and documentation. The optional third-party Qwen model was downloaded and tested in-browser after explicit user consent; its generated answer was incomplete and is not treated as verified safety guidance. Open-Meteo and OpenStreetMap/Overpass provide third-party data. No unverified participant contributions are claimed.

## Links
- GitHub: https://github.com/antigrativyuchun-netizen/frostguard-ai
- Production: https://frostguard-ai.vercel.app
- Demo video: not yet recorded. The official Hackstead: Winterfest 2026 event page and its current video requirements could not be located; the sub-minute script is only a draft and is not an asserted event rule. See [the script](./DEMO_SCRIPT.md), [subtitles](./DEMO_SUBTITLES.srt), and [recording instructions](./DEMO_RECORDING_GUIDE.md).
- Screenshot note: images in `docs/screenshots/` are local Playwright captures with mocked services. Genuine production captures from this audit are separate session artifacts.

Do not submit this draft until the demo and remaining verification are reviewed.
