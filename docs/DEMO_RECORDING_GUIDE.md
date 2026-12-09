# FrostGuard Demo Recording Guide

## Before recording
- Open https://frostguard-ai.vercel.app in a visible browser, bring it to the foreground, and confirm the production page loads.
- The English script is about 59 seconds, below the user's requested three-minute maximum. The official Hackstead: Winterfest 2026 event page and current video requirements could not be located, so this is not a claim about official rules.
- Record the visible production browser with Playwright `page.screencast` to a WebM file; save it in session artifacts for review rather than committing generated footage to the repository.
- Keep the browser visible for the entire capture. Confirm the selected production release and close unrelated tabs/notifications.
- Stay signed out and avoid showing private data, browser notifications, unrelated tabs, or credentials.
- Do not demonstrate sign-in, cloud data, two-browser Realtime, physical GPS, or RLS unless those exact behaviors have been manually verified.
- Production London facility results were verified in the Phase 20 route check (100 public results). Show 3D only if it renders successfully during recording; geographic coverage and public listings are not guaranteed.
- The screenshots under `docs/screenshots/` are local Playwright captures with mocked services. Do not present them as production footage.
- Record only facility results that appear successfully in the application. Public listings may be incomplete or outdated.

## Suggested sequence
Follow [the English script](./DEMO_SCRIPT.md) and [time-coded subtitles](./DEMO_SUBTITLES.srt). Keep the demo to the verified city-weather, map, preparedness, guide, and simulation-disclosure flows.

1. Start at `/app` and show a manually selected city's live weather card. Do not call it physical GPS.
2. Open `/app/weather` and show the provider timestamp, hourly details, ten-day outlook, rain/snow fields, and refresh countdown. State that no official warning is confirmed if the page shows none.
3. Open `/app/map`, wait for public facility results, and show markers/cards. Switch to **3D terrain** only if it visibly renders; do not claim facility availability or route safety.
4. Open `/app/checklist` and `/app/plan`; avoid deleting or overwriting existing user data.
5. Open `/app/assistant` only if a fresh, safe conversation is available. Do not delete saved browser chat history to prepare the demo; use a clean, authorized browser profile if needed. Show the predefined Safety Guide, not the previously observed incomplete local-model answer. The new response guard is not yet live-verified.
6. Open `/app/sos` and show the simulation-only disclosure without activating a real-world action.
7. End with the safety disclaimer and explicitly state that authenticated cloud sync and Realtime have not been verified.

The demonstration video is **not recorded**. A visible production page was used for the two-minute weather scheduler verification, but the integrated browser became hidden during a subsequent read-only route dry run; the recording skill requires a visible page. Bring a clean production browser page to the foreground before recording. The exact official Hackstead: Winterfest 2026 event page and video requirements remain unverified; use this sub-minute script only as a draft under the user's requested three-minute maximum. Production screenshots from prior audits are separate session artifacts; repository screenshots use mocked providers and must not be presented as production footage. Review the real recording and subtitles before adding a public video link to the Devpost draft. Do not claim physical GPS, live Realtime, RLS, or authenticated CRUD until those tests pass.
