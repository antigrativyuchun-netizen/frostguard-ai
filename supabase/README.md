# FrostGuard Supabase setup

The SQL migration in `migrations/` creates private, RLS-protected tables for profiles, preferences, checklist items, plans, plan items, notifications, SOS simulations, and fictional community incidents.

## Authentication required
The existing project reference and remote schema have not been inspected because the Supabase CLI access token is not available in this shell.

Do not apply migrations until:
1. Run `npx supabase login` in an interactive terminal.
2. Run `npx supabase projects list`.
3. Link only the dedicated FrostGuard project.
4. Run `npx supabase db diff --linked` or inspect `npx supabase db remote commit list`.
5. Run `npx supabase db lint --linked`.
6. Ask the project owner to approve the migration.
7. Apply with `npx supabase db push --linked`.

Do not reset or drop existing project objects.

## Frontend variables
Set these public variables in Vercel:

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Never add a `service_role` key or database password to Vercel frontend variables or Git.

## Function
The `facility-search` Edge Function is intended for public, bounded Overpass queries. Deployment and live testing require the linked project and Supabase CLI authentication.
