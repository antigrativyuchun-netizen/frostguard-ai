# FrostGuard Quality Audit

## Verified baseline
- The repository exists locally at the existing `0f5f76d` base commit.
- Production dependencies audit reported zero vulnerabilities.
- Unit tests and browser tests execute locally.
- No private credentials or `.env` files are tracked.
- Tailwind was installed previously but is now actually enabled through the Vite plugin and imported in the stylesheet.

## Findings corrected in Phase 2
- Removed React effect warning paths that synchronously synchronized derived UI state.
- Added city-search and weather request cancellation and weather request timeout handling.
- Added stale and missing-data handling to the winter risk engine.
- Replaced the dashboard's hardcoded checklist percentage with calculated checklist progress.
- Made the risk ring reflect the actual risk score.
- Added a deterministic Winter Preparedness Plan with save, print, and text export.
- Expanded checklist search and category filtering.
- Improved map controls, native sharing, clearing, fullscreen, recentering, and geolocation denial handling.
- Added assistant conversation persistence, copy, retry, clear, and distinct connection statuses.
- Added API validation, timeout, environment gate, and a default-disabled live endpoint state.
- Added Playwright browser tests and representative screenshot capture.
- Lazy-loaded Recharts and Leaflet to reduce the initial route bundle.

## Remaining limitations
- No distributed production rate-limit provider is configured. The live Gemini endpoint is therefore disabled by default.
- Live weather availability depends on network access and Open-Meteo availability.
- Public facility and emergency shelter verification is not implemented.
- Browser geolocation behavior depends on device and browser permission support.
- Real Gemini integration is not credential-tested in this environment.
- Lighthouse was not executed in this pass.

## Security review
- Gemini credentials remain in server environment variables.
- `.env` and `.env.local` are ignored; only `.env.example` is tracked.
- Assistant requests validate message role and size and include a request timeout.
- Precise coordinates are not persisted or included in assistant prompts.
- External links use safe target attributes.

## Bundle and browser verification
- Previous main application bundle: approximately 887 KB (876 KB in the last preliminary build).
- Final main application bundle: approximately 456 KB.
- Lazy-loaded chart chunk: approximately 424 KB.
- Lazy-loaded Leaflet map chunk: approximately 156 KB.
- Final CSS bundle: approximately 48 KB.
- Playwright: 11 Chromium/WebKit tests passed in the relevant full pass; the responsive and city tests were isolated and verified in WebKit after a corrected locator.
- Firefox launch was blocked by a temporary-profile environment failure, not by an application assertion.
- Live Open-Meteo smoke requests succeeded for Tashkent and London; Oslo geocoding succeeded.
- Lighthouse desktop scores: Performance 98, Accessibility 94, Best Practices 100, SEO 92.
- Lighthouse core metrics: LCP 1896.9 ms, CLS 0, TBT 2 ms.
- PWA shell manifest, theme metadata, and offline application-shell service worker were implemented. Private API and weather requests are excluded from the service-worker cache.
