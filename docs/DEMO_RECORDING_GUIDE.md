# FrostGuard Demo Recording Guide

## Before recording
- Open the production URL in the integrated browser and make sure the page is visible.
- Use the prepared Playwright script at `frostguard-production-demo.js`; it saves a WebM in the session files directory.
- If the page is hidden, reveal it before recording. Do not record mocked or hidden-page footage.
- Do not demonstrate sign-in, cloud data, two-browser Realtime, physical GPS, or RLS unless those specific behaviors have been manually verified.
- Record only facility results that appear successfully in the application. Public listings may be incomplete or outdated.

## Suggested sequence
- 0:00–0:08 live city weather
- 0:08–0:21 real production Safety Map results and selected facility
- 0:21–0:32 preparedness plan
- 0:32–0:42 predefined offline guidance
- 0:42–0:52 SOS simulation disclosure and limitations

The recording is currently **not captured**: browser visibility returned to `hidden` between tool calls after a reveal request, so the one-call recording requirement could not be met safely. The script is prepared but has not been run end-to-end. Genuine production dashboard and map screenshots are saved in the session files directory.
