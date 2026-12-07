# FrostGuard AI Project Explanation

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
