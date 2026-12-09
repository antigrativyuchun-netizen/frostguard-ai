# FrostGuard AI Demo Script

Target length: approximately 59 seconds. This is an editorial draft under the user's requested three-minute maximum; official Hackstead: Winterfest 2026 video rules were not located. Use only visible, verified production flows; do not claim physical GPS or cloud verification.

## 0:00–0:07 — Introduction
"FrostGuard brings winter-weather context and practical preparedness tools into one safety-focused app."

## 0:07–0:15 — Overview
"This Overview uses London, selected from city search; it is not device GPS. The risk score is an educational estimate."

## 0:15–0:26 — Weather
"Open-Meteo provides current conditions, hourly details, and a ten-day outlook. A foreground production test observed two scheduled requests 60 seconds apart; the provider timestamp stayed unchanged. No official warning is confirmed here."

## 0:26–0:36 — Safety Map
"The map displays public OpenStreetMap facility results. Listings, availability, and directions may be incomplete; this is not an authoritative directory."

## 0:36–0:45 — Preparedness
"The checklist starts with Prepare warm clothing, and the Winter Plan offers rules-based steps. Neither guarantees safety."

## 0:45–0:53 — Guidance and simulations
"Weather questions use forecast data; safety instructions use the predefined guide. Local AI remains experimental. SOS and Community are simulations only."

## 0:53–0:59 — Limitations and disclosure
"GPS and cloud Realtime remain unverified. Development assistance from ChatGPT and GitHub Copilot is disclosed in the submission."

## Recording notes
- Follow [the recording guide](./DEMO_RECORDING_GUIDE.md) and use [the matching subtitles](./DEMO_SUBTITLES.srt).
- Do not sign in, expose private data, or trigger real-world services.
- Use a manually selected city; do not describe it as physical GPS.
- Show 3D only if it renders successfully in the recording; terrain and building coverage vary by location.
- Do not claim authenticated CRUD, RLS isolation, or two-browser Realtime.
- The two-minute foreground production check observed two real scheduled weather requests 60 seconds apart; a sub-minute demo cannot show the full interval.
- Do not present optional local-model output as reliable: its previously tested answer was incomplete and low quality, and the Phase 20 response guard has not yet been retested live.
