# FrostGuard Demo Recording Guide

## Official requirement

Hackstead: Winterfest requires a 3–5 minute demonstration video. The prepared script targets approximately 4:00 minutes. The official rules also require a public source link, working application link, and description of what the project does, what it uses, and what was learned.

## Before recording

1. Open https://frostguard-ai.vercel.app in a clean browser profile.
2. Confirm the production route loads and the selected city is a non-private, manually selected city.
3. Use a 1920×1080 or 1280×720 browser window.
4. Close unrelated tabs, notifications, and private account information.
5. Keep the browser visible for the full capture.
6. Confirm that no account is signed in unless cloud behavior has been separately verified.
7. Review [the four-minute script](./DEMO_SCRIPT.md) and [subtitles](./DEMO_SUBTITLES.srt).

## Recording method

### macOS built-in recorder

1. Press **Shift + Command + 5**.
2. Choose **Record Selected Portion**.
3. Select the browser window or a 16:9 region.
4. Confirm microphone audio is enabled if narrating live.
5. Click **Record**.
6. Run the script without opening private pages or triggering real services.
7. Stop recording with the menu-bar control.
8. Review the resulting MOV for duration, audio, and accidental private content.

### Integrated browser or Playwright

Use `page.screencast` only when the page is visible. Save the WebM in the session artifact folder, not in the repository. Use the script as a fixed sequence and review the result before upload.

## Shot sequence

1. Landing page and responsive navigation.
2. Overview with a manually selected city.
3. Weather page, timestamp, hourly detail, ten-day forecast, and refresh countdown.
4. Alert/advisory disclosure.
5. Safety Map, public facility cards, external directions, and 3D only if successful.
6. Checklist and Winter Plan.
7. Safety Assistant with a weather-backed answer and predefined guide.
8. Architecture/disclosure screens.
9. SOS simulation-only disclosure.

## Do not record

- Exact home coordinates or a precise location label.
- Account email addresses or identifiers.
- Supabase dashboard credentials or test accounts.
- A fabricated official warning.
- A real SOS, emergency call, or community message.
- Physical GPS unless independently verified.
- Cloud Realtime, authenticated CRUD, or RLS unless independently verified.
- Local AI output that is incomplete or misleading.

## After recording

- Verify duration is 3:00–5:00.
- Check narration and subtitles for alignment.
- Confirm no private data appears.
- Export a 1080p MP4 when practical.
- Store the final file outside the repository.
- Upload to YouTube Unlisted or another Devpost-supported host only after explicit authorization.
- Add the approved URL to the Devpost draft. Do not invent a URL before upload.
