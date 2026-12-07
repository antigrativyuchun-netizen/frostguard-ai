# FrostGuard AI Project Explanation

## O'zbekcha qisqa tushuntirish
FrostGuard AI — qishki ob-havo xavfini tushunish, uy, avtomobil yoki oila uchun tayyorgarlik rejasini tuzish va talabalar/hamjamiyat uchun xavfsizlik bo'yicha ta'limiy yo'l-yo'riq beradigan React ilovasi.

FrostGuard AI is an educational winter preparedness application.

## Weather
The app searches cities through the Open-Meteo geocoding service and requests forecasts through Open-Meteo. Requests have cancellation and timeout handling. The latest response is cached in LocalStorage and clearly labeled when cached.

## Risk assessment
The winter risk estimate is deterministic. It combines temperature, wind, gust, and snowfall thresholds. Missing or stale weather produces Unknown. It is a preparation indicator, not an official warning or prediction.

## Preparedness plan
Users choose an activity. FrostGuard combines common preparation actions, activity-specific actions, and current educational weather factors. Items can be completed, saved locally, printed, or exported. Completion does not guarantee safety.

## Local persistence
Theme, units, city preference, checklist items, chat history, plan, and simulation history use validated browser LocalStorage keys.

## Gemini assistant
A Vercel serverless endpoint validates and limits requests and keeps credentials server-side. The live endpoint is disabled unless explicitly enabled after external abuse protection is configured. Otherwise the UI uses the built-in predefined Safety Guide.

## Emergency features
SOS and community reports are demonstrations. They never call, message, publish, or notify real emergency services. Real emergencies require the appropriate official local emergency number or authority.

## Privacy
Location access is consent-based. Precise coordinates are not stored permanently or sent to Gemini.

## Judge questions and answers
1. **What problem does FrostGuard solve?** It helps people prepare before and during winter conditions using weather, checklists, plans, and educational guidance.
2. **Does it replace emergency services?** No. It is explicitly educational and the SOS feature is only a simulation.
3. **Where does weather come from?** Open-Meteo forecast and geocoding APIs.
4. **How is risk calculated?** A documented rules engine combines temperature, wind, gust, and snowfall inputs.
5. **What is the risk output?** Low, Moderate, High, Severe, or Unknown when data is missing or stale.
6. **Is the risk medically or officially validated?** No. It is an educational estimate.
7. **How does the preparedness plan work?** It combines an activity, checklist progress, current weather factors, and predefined safety actions.
8. **Can the plan guarantee safety?** No. The interface and export explicitly state this limitation.
9. **How are plans saved?** Locally in browser LocalStorage.
10. **Does Gemini work without credentials?** Yes. The rules-based Safety Guide remains available.
11. **What is the Gemini endpoint?** A Vercel serverless POST endpoint using a server-side API key.
12. **Why is live AI disabled by default?** To avoid abuse and API quota exhaustion without distributed rate limiting.
13. **How is location privacy handled?** Geolocation requires consent and precise coordinates are not permanently stored or sent to Gemini.
14. **Where are map tiles from?** OpenStreetMap.
15. **Are facilities verified?** No fictitious or unverified facilities are shown.
16. **How is the SOS feature different from emergency SOS?** It creates only a local demo record and sends no calls or messages.
17. **What does PWA support provide?** Installable metadata and an application-shell cache; private API and weather requests are not cached.
18. **How is TypeScript used?** Components, services, storage, weather, and API contracts are typed.
19. **How can the app be deployed?** Build with Vite and deploy on Vercel with the serverless API preserved.
20. **What remains unverified?** Live Gemini credentials, external distributed abuse protection, and Firefox launch in this macOS session.
