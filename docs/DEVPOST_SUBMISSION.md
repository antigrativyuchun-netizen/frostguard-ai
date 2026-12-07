# FrostGuard AI

## Elevator pitch
A responsive winter safety platform for weather awareness, practical preparedness, consent-based maps, and clearly labeled emergency simulations.

## Inspiration
Winter emergencies benefit from calm planning and transparent educational tools that do not replace official emergency services.

## What it does
FrostGuard provides live weather data, an educational winter risk estimate, preparedness tracking, a consent-based map, an offline safety assistant, resources, and local simulations.

## How it was built
React, TypeScript, Vite, React Router, Framer Motion, Recharts, Leaflet, Open-Meteo, Gemini, Vercel Functions, and Vitest.

## Challenges and limitations
Weather, location permissions, network availability, API quotas, and official emergency information vary by region. The project uses transparent demo and cached states rather than presenting unverified data as official.

## Verified quality
- Direct bounded Overpass shell probes returned real OSM results: Tashkent 1511 elements, Samarkand 346, London 1079, Seoul 1229. Production endpoint integration remains pending live verification.
- Supabase REST connectivity and migration history were verified; authenticated two-account Realtime/RLS testing remains pending.
- 8 unit tests passed.
- 11 Chromium browser tests passed.
- 12 WebKit browser tests passed in the combined pass where applicable; the isolated city test passed after a corrected locator.
- Lighthouse desktop: Performance 98, Accessibility 94, Best Practices 100, SEO 92.
- TypeScript, lint, and production build passed.
- 26 Chromium/WebKit browser tests passed.
- GitHub Actions release run passed.
- GitHub and Vercel production releases are verified.
- Live Tashkent Open-Meteo smoke request succeeded.
- Live Overpass facility search could not be verified because the public provider timed out/returned 406 in this environment.
- Gemini requires credentials and the live endpoint is disabled by default until abuse protection is configured.

## What's next
Authoritative local alerts, localization, and broader validated facility data.

## Third-party credits
Open-Meteo, OpenStreetMap, Lucide, Recharts, Ready.gov, National Weather Service, CDC, and American Red Cross.

## Links
- Live website: https://frostguard-ai.vercel.app
- GitHub: https://github.com/antigrativyuchun-netizen/frostguard-ai
