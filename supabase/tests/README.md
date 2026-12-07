# Supabase security tests

The RLS isolation test requires a Supabase/Postgres environment with `pgTAP`.
It creates two synthetic auth users and verifies that private checklist and
community demo records are inaccessible across accounts.

Run only against a dedicated local test database or ephemeral CI database.
Never run destructive security tests against production.
