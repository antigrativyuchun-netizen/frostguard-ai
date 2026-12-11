# FrostGuard AI — Four-Minute Demo Script

Target duration: approximately 4:00. Use only verified production behavior. A manual city selection is not physical GPS. Do not show private data or claim unverified cloud, GPS, notification, or local-model behavior.

## 00:00–00:25 — Introduction

"Winter emergencies can become dangerous quickly, but preparation should be calm, understandable, and accessible. FrostGuard AI brings weather context, public safety-map information, and practical preparedness tools into one responsive application. Its mission is to help people stay aware and prepared without pretending to replace official alerts or emergency services."

"I built FrostGuard for the Hackstead: Winterfest theme of Winter Emergency Services. The app is designed for guests as well as users who choose optional account synchronization."

## 00:25–00:50 — Premium experience

"The landing page introduces the app with a responsive, animated interface. Here is the dashboard in light mode. FrostGuard adapts to phones, tablets, and desktops, with a dark theme available from the header."

"The overview brings current conditions, a transparent educational winter-risk estimate, quick actions, and preparation status together. The risk score is an estimate, not an official warning or a guarantee of safety."

## 00:50–01:35 — Live weather

"The Weather page uses Open-Meteo for worldwide city search and forecast data. I am selecting London manually; this demonstrates city weather, not device GPS."

"The page shows the provider timestamp, current temperature, feels-like temperature, humidity, wind, rain, snowfall, and the next refresh countdown. It also displays hourly detail and a ten-day outlook. A foreground production check observed two actual Open-Meteo requests exactly sixty seconds apart while the page was visible and online."

"The provider timestamp remains unchanged when the upstream data is unchanged. FrostGuard does not invent changing temperatures merely to make the interface look active."

"The selected location synchronizes with the dashboard and map. Weather questions in the assistant use the same forecast data rather than generated weather facts."

## 01:35–02:00 — Alerts and advisories

"FrostGuard separates official weather warnings from its own educational forecast-based advisories. Official warning availability depends on the upstream source and location."

"The advisory engine identifies conditions such as rain, snow, freezing precipitation, wind, cold, and reduced visibility. Every FrostGuard advisory is clearly labeled as educational and not an official emergency alert."

"No official warning is confirmed in this capture. Users should still follow local official forecasts and emergency instructions."

## 02:00–02:40 — Safety Map

"The Safety Map combines Leaflet and OpenStreetMap with optional MapLibre 3D terrain. It supports 2D and 3D views, map controls, and public hospital, pharmacy, clinic, fire-station, and police-station searches."

"These results come from public OpenStreetMap and Overpass data. Facility details and external directions are available, but listings may be incomplete or outdated and are not an authoritative directory."

"The 3D view adds terrain and building context where the selected map provider supplies it. A fallback 2D map remains available."

## 02:40–03:05 — Preparedness

"The checklist starts with Prepare warm clothing and supports adding, editing, deleting, completing, searching, categories, progress, and local persistence."

"The Winter Preparedness Plan turns a chosen scenario into practical steps. It can be saved, printed, and exported. It is rules-based guidance, not a promise that a plan will prevent harm."

## 03:05–03:30 — Safety Assistant

"The assistant answers weather questions using actual forecast data. It also provides a predefined, labeled Safety Guide for common preparation and emergency-safety topics."

"Optional local AI uses WebLLM and Qwen2.5 with explicit consent. The model is experimental, and incomplete or interrupted output falls back to dependable predefined guidance. This demonstration does not present local AI as unrestricted or guaranteed."

## 03:30–03:45 — Architecture and security

"FrostGuard is built with React, TypeScript, Vite, and React Router. Open-Meteo supplies weather, OpenStreetMap and Overpass supply public facilities, and MapLibre and Leaflet provide mapping. Supabase is available for optional account synchronization."

"Cloud Sync remains off until the user chooses it. Authentication and row-level security are designed to isolate private records. The application does not ship a service-role key."

"Automated checks cover the core interface and provider-shaped responses, but authenticated cloud behavior and physical-device location still require separate live verification."

## 03:45–04:00 — Safety and closing

"SOS and Community are clearly labeled simulations. They do not contact emergency services or other people."

"ChatGPT and GitHub Copilot assisted with planning, code, debugging, tests, and documentation. The participant reviewed the work and remains responsible for the submitted claims."

"FrostGuard is a practical winter-preparedness prototype. For real emergencies, follow official local forecasts and contact official emergency services. Stay warm, stay aware, and stay safe."

## Recording notes

- Use a clean browser profile and a manually selected city.
- Do not show account emails, exact personal coordinates, private checklist data, or credentials.
- Show 3D only if it renders successfully.
- Do not demonstrate Supabase Realtime, physical GPS, or real notifications unless separately verified.
- Keep the final recording between 3:00 and 5:00 minutes.
