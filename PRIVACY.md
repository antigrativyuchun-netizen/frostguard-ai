# Privacy

FrostGuard uses browser storage for preferences, checklist progress, plans, and local simulations. Cloud Sync is optional and requires a signed-in account plus explicit consent.

## Location

Geolocation is requested only after consent. The application uses coordinates to retrieve weather and center map views. Precise coordinates are not intentionally persisted as a permanent profile field, and location sharing requires explicit user action.

Do not publish screenshots containing a precise home address, exact personal coordinates, account email, or account identifiers.

## Cloud data

When Cloud Sync is enabled, supported records are stored in the user's Supabase account and protected by row-level security. The browser uses only public client configuration. Service-role keys and database credentials must never be committed or exposed to the browser.

## Third-party services

The application may send selected location or city queries to Open-Meteo, geocoding, map, and public facility providers. Optional local AI inference stays in the browser. The optional Gemini endpoint is server-side and disabled by default.

## User controls

The Settings page provides local-data clearing and Cloud Sync controls. Guest data is not copied into an account without consent.
