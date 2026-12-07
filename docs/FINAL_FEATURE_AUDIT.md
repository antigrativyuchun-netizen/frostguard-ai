# FrostGuard AI Final Feature Audit

## Release status
- Production URL: https://frostguard-ai.vercel.app (HTTP 200 in this pass).
- Repository: https://github.com/antigrativyuchun-netizen/frostguard-ai
- Latest pushed `main` commit before this release: `0b79a1c993329adfa110baf0f0ac7f3e870e7654`.
- GitHub Actions for that commit passed (run `47863024508`).
- This local release candidate has not yet been pushed or deployed; the old production release remains the only production evidence.

## Local verification in this pass
- Standalone runtime validation: 7/7 assertions passed, including lint, typecheck, unit tests, Chromium/WebKit E2E, production build, production dependency audit, and a local HTTP 200 probe. Result: `.tsupgrader/runtime-validation/standalone-result.json`.
- Unit tests: 23 passed.
- Chromium/WebKit E2E: 32 passed; 2 Supabase-auth cases skipped because Supabase is not configured in the local test environment. Weather, geocoding, and facility results are mocked in this suite.
- `npm run lint`, `npm run typecheck`, `npm run build`, and `npm audit --omit=dev` passed; the dependency audit reported zero production vulnerabilities. Lint still reports React warnings.
- The production build reports intentionally deferred heavy integrations: MapLibre 3D (1,097.73 KB), WebLLM library (5,908.40 KB) and worker (6,124.85 KB). The app shell is 520.10 KB, WeatherCharts 432.83 KB, and the 2D Safety Map 170.22 KB. The 3D map and charts are lazy loaded; WebLLM is not loaded until the user consents and starts local generation. These warnings have not been hidden by increasing the warning limit.
- The overview forecast’s duplicate degree symbol was corrected and has a browser regression assertion.
- The screenshots under `docs/screenshots/` are local Playwright captures with mocked services. They are not production evidence.

## Supabase and authentication
- The existing migration and public-key connectivity were verified in an earlier pass. No schema or RLS policy was weakened in this change set.
- The local implementation scopes app storage by signed-in user, copies supported guest data only after explicit consent, hydrates the account snapshot before syncing, preserves remote records while merging new local-only records, and subscribes to PostgreSQL Changes for checklist, preferences, plans/items, notifications, and private simulation records.
- Profile display name and selected-city preferences are included in cloud CRUD/hydration; preference coordinates are preserved. Repeated sync requests are coalesced to reduce duplicate plan creation.
- Real sign-up/email verification, password or link sign-in, recovery, sign-out/account switching, authenticated CRUD, persistence across restart, two-account RLS isolation, and two-browser Realtime remain unverified. No test accounts were created and no credentials were used.
- Concurrent-edit conflict resolution and offline/reconnect behavior have not been validated against Supabase; do not claim those guarantees.
- `supabase/tests/rls_isolation.sql` contains eight transaction-scoped assertions and rolls back its fixture data. It has not been run against an isolated test database. Do not run it against production.
- Do not include service-role keys, database passwords, or test credentials in browser code or chat.

## Location, weather, facilities, and safety
- The automatic GPS flow and real physical coordinates have not been tested on a device in this pass. Browser tests cover mocked permission denial only.
- A direct live Open-Meteo request for London returned 8.5°C, 168 hourly rows, and seven daily rows. The local browser page used cached Tashkent data after its live request was aborted; this does not prove browser-rendered live weather for this release.
- An earlier production verification reported current Tashkent weather and actual facility cards/markers, selection, and directions. These were not visually re-verified against production in this pass; API success alone does not establish that production markers render.
- Weather is supplied by Open-Meteo. Facility listings use public OpenStreetMap/Overpass data and may be incomplete or outdated. Availability and route safety are not independently validated.
- The optional MapLibre 3D mode is implemented and lazy loaded locally but has not been browser-verified.
- The optional WebLLM Qwen2.5 0.5B mode is consent-gated and lazy loaded. The model was not downloaded or run; availability and generation remain unverified on a supported WebGPU device.
- SOS and Community are explicitly simulations; no emergency service is contacted. The offline Safety Guide is predefined content, not live AI.

## Performance and demo
- The latest previously reported Lighthouse Performance score is 92; it was not re-measured for the current release candidate. Current local changes have not been deployed.
- No demonstration video was captured. The English script, matching SRT subtitles, and manual recording guide are in `docs/`. Do not present mocked screenshots as production footage.
- The Devpost material is a draft and has not been submitted.

## Remaining manual actions
1. In Supabase Dashboard → Authentication → Users, create two dedicated test users and complete email verification; do not share passwords or tokens in chat. No account is created until separately authorized.
2. With those accounts, verify Auth, consented CRUD, refresh/sign-out persistence, two-browser Realtime, and cross-user RLS in an isolated test environment.
3. Use a physical MacBook or phone to test GPS permission grant/denial, location label, weather, map synchronization, accuracy, sharing, and clipboard behavior. Keep precise coordinates private.
4. Visually confirm current production map markers and facility interactions; separately test the local optional 3D mode.
5. Re-measure Lighthouse on the exact deployed revision and decide whether the large lazy chunks materially affect the experience.
6. After release, verify the exact deployed commit, Vercel deployment, production UI, and current Lighthouse scores.
7. Record the reviewed demo video and add its URL to the Devpost draft.
