# FrostGuard Demo Recording Guide

## Before recording
- Open https://frostguard-ai.vercel.app in a visible browser and confirm the page loads.
- Keep the recording under three minutes; the prepared script is about 55 seconds.
- On macOS, press `Shift-Command-5`, choose **Record Selected Portion** or **Record Entire Screen**, and select only the browser. Start recording, follow the script, then press the Stop button in the menu bar. QuickTime Player → **File → New Screen Recording** is an alternative.
- Keep the browser visible in the foreground for the entire capture. Confirm the selected production release and close unrelated tabs/notifications.
- Stay signed out and avoid showing private data, browser notifications, unrelated tabs, or credentials.
- Do not demonstrate sign-in, cloud data, two-browser Realtime, physical GPS, or RLS unless those exact behaviors have been manually verified.
- The production 3D map and facility list were visually verified at commit `c6aa99c`; geographic coverage and public listings are not guaranteed.
- The screenshots under `docs/screenshots/` are local Playwright captures with mocked services. Do not present them as production footage.
- Record only facility results that appear successfully in the application. Public listings may be incomplete or outdated.

## Suggested sequence
Follow [the English script](./DEMO_SCRIPT.md) and [time-coded subtitles](./DEMO_SUBTITLES.srt). Keep the demo to the verified city-weather, map, preparedness, predefined-guide, and simulation-disclosure flows.

1. Start at `/app` and show the selected city's live weather card.
2. Open `/app/weather` and briefly show the timestamp and refresh countdown.
3. Open `/app/map`, wait for the public facility results, switch to **3D terrain**, and select a visible facility card to show its details. Do not claim its availability or route safety.
4. Open `/app/checklist` without changing or deleting existing tasks.
5. Open `/app/assistant` and point out the predefined-guidance disclosure.
6. Open `/app/sos` and show the simulation-only disclosure without pressing the simulation button.
7. End with the safety disclaimer. Keep the final video below three minutes.

The demonstration video is **not recorded**. The automated recorder could not proceed because the browser remained hidden when recording started; use the visible-browser steps above. The production screenshots captured for this audit are saved in the session artifacts, not in `docs/screenshots/`. Save the original recording for review, confirm the captions match what is shown, and add its reviewed public link to the Devpost draft. Do not claim physical GPS, live Realtime, RLS, or authenticated CRUD in the narration until those tests pass.
