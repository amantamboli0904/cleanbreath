-- CleanBreath Supabase / PostgreSQL Schema with Row-Level Security (RLS)

create extension if not exists "pgcrypto";

create table if not exists public.cities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  state text,
  country text,
  lat double precision not null,
  lon double precision not null,
  is_favorite boolean not null default false,
  last_aqi integer,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id text not null,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  age_band text not null check (age_band in ('child_0_5','child_6_12','teen_13_17','adult_18_59','elderly_60_plus')),
  conditions text[] not null default '{}',
  routine text not null check (routine in ('school','office','outdoor_work','home')),
  threshold_aqi integer not null,
  rule_explanation text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.exposure_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  household_id text not null,
  day_label text not null,
  start_hour integer not null check (start_hour >= 0 and start_hour <= 23),
  place text not null check (place in ('home','school','commute','market','workplace','outdoors')),
  duration_minutes integer not null check (duration_minutes > 0 and duration_minutes <= 1440),
  mask text not null check (mask in ('none','surgical','n95')),
  purifier_on boolean not null default false,
  windows_closed boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.communities (
  code text primary key,
  name text not null,
  type text not null check (type in ('RWA','School','Office')),
  city text not null,
  at_risk_members_count integer not null default 0,
  total_co2_saved_kg numeric(10,2) not null default 0,
  total_clean_air_hours integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_code text not null references public.communities(code) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  points integer not null default 0,
  co2_saved_kg numeric(10,2) not null default 0,
  clean_air_hours integer not null default 0,
  joined_at timestamptz not null default now()
);

create table if not exists public.hotspot_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  category text not null check (category in ('waste','leaf','crop')),
  city text not null,
  area_label text not null,
  lat double precision not null,
  lon double precision not null,
  description text not null,
  reported_at timestamptz not null default now()
);

create table if not exists public.daily_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  city text not null,
  aqi integer not null,
  scale text not null,
  headline text not null,
  kids_elders_advice text not null,
  best_window_line text not null,
  whatsapp_forward_text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.myth_entries (
  id text primary key,
  belief text not null,
  verdict text not null check (verdict in ('Fact','Partially True','Myth')),
  explanation text not null,
  source_label text not null,
  source_url text not null
);

create table if not exists public.plan_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  household_id text not null,
  city text not null,
  aqi integer not null,
  prompt_version text not null,
  source text not null check (source in ('gemini','rule-fallback')),
  target_member_name text,
  plan_json jsonb not null,
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security (RLS) on all tables
alter table public.cities enable row level security;
alter table public.household_members enable row level security;
alter table public.exposure_logs enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.hotspot_reports enable row level security;
alter table public.daily_cards enable row level security;
alter table public.myth_entries enable row level security;
alter table public.plan_runs enable row level security;

-- Owner-scoped policies for private household data
create policy "Users manage own cities" on public.cities
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own household members" on public.household_members
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own exposure logs" on public.exposure_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own plan runs" on public.plan_runs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own daily cards" on public.daily_cards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Public read + authenticated/guest-safe community & civic hotspot policies
create policy "Anyone can view communities" on public.communities
  for select using (true);

create policy "Authenticated users create communities" on public.communities
  for insert with check (auth.uid() is not null);

create policy "Anyone can view community leaderboard" on public.community_members
  for select using (true);

create policy "Authenticated users join communities" on public.community_members
  for insert with check (auth.uid() = user_id);

create policy "Anyone can view hotspot reports" on public.hotspot_reports
  for select using (true);

create policy "Authenticated users submit hotspots" on public.hotspot_reports
  for insert with check (auth.uid() = reporter_id);

create policy "Public read myth library" on public.myth_entries
  for select using (true);
