# GitHub and Vercel Release Plan

## Repository
- Name: `frostguard-ai`
- Visibility: public only after explicit approval
- Description: "A winter emergency preparedness platform featuring live weather, explainable risk assessment, personalized safety plans, and transparent emergency simulations."
- Suggested topics: react, typescript, tailwindcss, hackathon, winter-safety, emergency-preparedness, weather-api, pwa, gemini-ai

## Publication sequence
1. Confirm the repository name and active GitHub account.
2. Create the public repository.
3. Add `origin` without changing existing Git history.
4. Push `main`.
5. Verify repository contents and GitHub Actions.

No repository or remote action has been performed in this release pass.

## Vercel sequence
1. Import the approved GitHub repository.
2. Use Vite framework defaults and `dist` output.
3. Add server-only Gemini environment variables only if the participant supplies credentials.
4. Keep `AI_ENDPOINT_ENABLED=false` until distributed abuse protection is configured.
5. Deploy and verify nested SPA routes and `/api/assistant`.
6. Do not publish a live URL until deployment succeeds.
