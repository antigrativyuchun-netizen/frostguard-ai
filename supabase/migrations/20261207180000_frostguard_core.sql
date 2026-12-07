create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark','light','system')),
  temperature_unit text not null default 'celsius' check (temperature_unit in ('celsius','fahrenheit')),
  selected_city jsonb not null default '{"name":"Tashkent","latitude":41.2995,"longitude":69.2401,"country":"Uzbekistan"}'::jsonb,
  language text not null default 'en',
  reduced_motion boolean not null default false,
  notification_preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  category text not null check (char_length(category) between 1 and 80),
  completed boolean not null default false,
  completed_at timestamptz,
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.preparedness_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_type text not null check (char_length(activity_type) between 1 and 100),
  selected_city text not null check (char_length(selected_city) between 1 and 120),
  educational_risk_level text not null check (educational_risk_level in ('Low','Moderate','High','Severe','Unknown')),
  weather_data_timestamp timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.preparedness_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.preparedness_plans(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null check (char_length(description) <= 1000),
  completed boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) <= 500),
  category text not null check (char_length(category) <= 40),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.sos_simulations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  simulation_type text not null check (char_length(simulation_type) <= 80),
  simulation_status text not null default 'simulated' check (simulation_status in ('simulated','cancelled','completed')),
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.community_demo_incidents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (char_length(category) <= 80),
  fictional_location text not null check (char_length(fictional_location) <= 160),
  simulated_status text not null default 'Simulated' check (simulated_status in ('Simulated','Monitoring','Resolved','Closed')),
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists checklist_items_user_updated_idx on public.checklist_items(user_id, updated_at desc);
create index if not exists plans_user_updated_idx on public.preparedness_plans(user_id, updated_at desc);
create index if not exists plan_items_plan_sort_idx on public.preparedness_plan_items(plan_id, sort_order);
create index if not exists notifications_user_created_idx on public.user_notifications(user_id, created_at desc);
create index if not exists sos_user_created_idx on public.sos_simulations(user_id, created_at desc);
create index if not exists community_user_updated_idx on public.community_demo_incidents(user_id, updated_at desc);

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.checklist_items enable row level security;
alter table public.preparedness_plans enable row level security;
alter table public.preparedness_plan_items enable row level security;
alter table public.user_notifications enable row level security;
alter table public.sos_simulations enable row level security;
alter table public.community_demo_incidents enable row level security;

create policy "profiles own select" on public.profiles for select using (auth.uid() = id);
create policy "profiles own insert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles own update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles own delete" on public.profiles for delete using (auth.uid() = id);

create policy "preferences own select" on public.user_preferences for select using (auth.uid() = user_id);
create policy "preferences own insert" on public.user_preferences for insert with check (auth.uid() = user_id);
create policy "preferences own update" on public.user_preferences for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "preferences own delete" on public.user_preferences for delete using (auth.uid() = user_id);

create policy "checklist own select" on public.checklist_items for select using (auth.uid() = user_id);
create policy "checklist own insert" on public.checklist_items for insert with check (auth.uid() = user_id);
create policy "checklist own update" on public.checklist_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "checklist own delete" on public.checklist_items for delete using (auth.uid() = user_id);

create policy "plans own select" on public.preparedness_plans for select using (auth.uid() = user_id);
create policy "plans own insert" on public.preparedness_plans for insert with check (auth.uid() = user_id);
create policy "plans own update" on public.preparedness_plans for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "plans own delete" on public.preparedness_plans for delete using (auth.uid() = user_id);

create policy "plan_items own select" on public.preparedness_plan_items for select using (
  exists (select 1 from public.preparedness_plans p where p.id = plan_id and p.user_id = auth.uid())
);
create policy "plan_items own insert" on public.preparedness_plan_items for insert with check (
  exists (select 1 from public.preparedness_plans p where p.id = plan_id and p.user_id = auth.uid())
);
create policy "plan_items own update" on public.preparedness_plan_items for update using (
  exists (select 1 from public.preparedness_plans p where p.id = plan_id and p.user_id = auth.uid())
) with check (
  exists (select 1 from public.preparedness_plans p where p.id = plan_id and p.user_id = auth.uid())
);
create policy "plan_items own delete" on public.preparedness_plan_items for delete using (
  exists (select 1 from public.preparedness_plans p where p.id = plan_id and p.user_id = auth.uid())
);

create policy "notifications own select" on public.user_notifications for select using (auth.uid() = user_id);
create policy "notifications own insert" on public.user_notifications for insert with check (auth.uid() = user_id);
create policy "notifications own update" on public.user_notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications own delete" on public.user_notifications for delete using (auth.uid() = user_id);

create policy "sos own select" on public.sos_simulations for select using (auth.uid() = user_id);
create policy "sos own insert" on public.sos_simulations for insert with check (auth.uid() = user_id);
create policy "sos own update" on public.sos_simulations for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "sos own delete" on public.sos_simulations for delete using (auth.uid() = user_id);

create policy "community own select" on public.community_demo_incidents for select using (auth.uid() = user_id);
create policy "community own insert" on public.community_demo_incidents for insert with check (auth.uid() = user_id);
create policy "community own update" on public.community_demo_incidents for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "community own delete" on public.community_demo_incidents for delete using (auth.uid() = user_id);

alter publication supabase_realtime add table public.checklist_items, public.preparedness_plans, public.preparedness_plan_items, public.user_notifications, public.sos_simulations, public.community_demo_incidents, public.user_preferences;

create or replace function public.handle_new_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_profile();
