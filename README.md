# FrostGuard AI

FrostGuard AI is a responsive winter emergency preparedness application for the Hackstead: Winterfest 2026 hackathon.

**Slogan:** Stay warm. Stay aware. Stay safe.

## Features
- Open-Meteo weather and geocoding with cached fallback
- Transparent educational winter risk estimate
- Persistent safety checklist
- Consent-based Leaflet/OpenStreetMap view
- Clearly labeled SOS and community simulations
- Gemini assistant with offline fallback
- Searchable safety resource library

## Local development
```bash
npm install
npm run dev
```
`npm run dev` runs the frontend. The `/api/assistant` endpoint requires Vercel CLI or a deployed Vercel environment.

## Gemini configuration
Copy `.env.example` to `.env.local` and set server-only variables:

```text
GEMINI_API_KEY=your_server_side_key
GEMINI_MODEL=gemini-2.5-flash
```

Never use a `VITE_` prefix for private credentials.

## Validation
```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Vercel
Import the GitHub repository in Vercel, add server-side Gemini environment variables if desired, and deploy. The app remains usable without a key.

## Credits
- Weather: [Open-Meteo](https://open-meteo.com/)
- Map: [OpenStreetMap](https://www.openstreetmap.org/)
- Icons: Lucide
- Charts: Recharts
- Optional AI: Google Gemini

Educational use only. Not an official warning or emergency service.
