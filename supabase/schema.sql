-- =============================================================================
-- MOB — Esquema PostgreSQL + RLS + Realtime para Supabase (Ciclo #5 Cloud + AR)
-- Idempotente: seguro de ejecutar múltiples veces en Supabase SQL Editor.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Perfiles de usuario (Idioma ES/EN + Inercia SDT + Medidor MOB 0->100% + Atributos)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Jugador',
  locale text not null default 'es' check (locale in ('es', 'en')),
  momentum_score int not null default 42 check (momentum_score between 0 and 100),
  mob_charge int not null default 82 check (mob_charge between 0 and 99),
  mob_cycle_sources jsonb not null default '{"determinacion": 24, "coraje": 18, "vinculo": 16, "claridad": 24}'::jsonb,
  mob_shield_until timestamptz,
  mob_hundred_moments jsonb not null default '[]'::jsonb,
  attribute_xp jsonb not null default '{"energia": 120, "fuerza": 100, "enfoque": 110, "disciplina": 105}'::jsonb,
  invite_code text unique not null default upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6)),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists locale text not null default 'es';

-- 2. Respaldo y sincronización multi-dispositivo del estado Local-First de MOB
create table if not exists public.user_state_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state_payload jsonb not null default '{}'::jsonb,
  client_updated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Salas cooperativas Dúo / Amigos por código compartido (ej. MOB-4K9P)
-- Comparte únicamente métricas públicas (% del día, etapas de Operación Dúo y saludos),
-- manteniendo medidas corporales y nutrición 100% privadas en user_state_snapshots.
create table if not exists public.duo_shared_rooms (
  room_code text primary key,
  updated_by uuid references auth.users(id) on delete set null,
  summary_payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Hábitos calibrados por niveles Bronce / Plata / Oro
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  icon text not null default 'footprints',
  time_of_day text not null check (time_of_day in ('morning', 'afternoon', 'evening', 'anytime')),
  primary_attribute text not null check (primary_attribute in ('energia', 'fuerza', 'enfoque', 'disciplina')),
  secondary_attribute text check (secondary_attribute in ('energia', 'fuerza', 'enfoque', 'disciplina')),
  tiers jsonb not null,
  is_shared_duo boolean not null default false,
  active_days int[] not null default '{0,1,2,3,4,5,6}',
  created_at timestamptz not null default now()
);

-- 5. Registros diarios de hábitos
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  log_date date not null,
  tier text not null check (tier in ('bronze', 'silver', 'gold')),
  minutes_logged int not null default 5,
  completed_with_duo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

-- 6. Tareas y Misiones Principales / Micro-pasos anti-aplazamiento
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  scheduled_date date not null,
  time_of_day text not null default 'anytime',
  optional_time text,
  is_main_mission boolean not null default false,
  primary_attribute text not null default 'enfoque',
  completed boolean not null default false,
  postpone_count int not null default 0,
  micro_steps jsonb not null default '[]'::jsonb,
  duo_sos_active boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. Vínculo 1-a-1 Dúo y Crew de amigos
create table if not exists public.duo_links (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  synergy_days int not null default 1,
  last_nudge jsonb,
  created_at timestamptz not null default now(),
  unique (user_a, user_b)
);

create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  challenge_title text,
  target_medals int not null default 25,
  created_at timestamptz not null default now()
);

create table if not exists public.crew_members (
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);

-- 8. Antropometría US Navy + Fuerza (Gym) + Nutrición (ARGENFOODS / OFF AR / USDA)
create table if not exists public.body_metrics_phase2 (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  measured_at date not null default current_date,
  sex text not null default 'male' check (sex in ('male', 'female')),
  height_cm numeric(5,2) not null,
  weight_kg numeric(5,2) not null,
  neck_cm numeric(5,2) not null,
  waist_cm numeric(5,2) not null,
  hip_cm numeric(5,2),
  shoulders_cm numeric(5,2),
  chest_cm numeric(5,2),
  biceps_cm numeric(5,2),
  thigh_cm numeric(5,2),
  calf_cm numeric(5,2),
  estimated_body_fat_pct numeric(4,1),
  waist_to_height_ratio numeric(4,3) not null default 0,
  shoulder_to_waist_ratio numeric(4,2),
  morphological_profile text not null default 'balanced' check (
    morphological_profile in ('athletic-meso', 'lean-agile', 'power-enduro', 'balanced')
  ),
  mode_used text not null default 'solo' check (mode_used in ('solo', 'assisted')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  muscle_group text not null check (muscle_group in ('push', 'pull', 'legs', 'core')),
  is_compound boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid not null references public.gym_exercises(id) on delete cascade,
  logged_date date not null default current_date,
  weight_kg numeric(6,2) not null check (weight_kg > 0),
  reps int not null check (reps > 0),
  estimated_1rm_kg numeric(6,1) not null,
  volume_kg numeric(8,1) not null,
  is_pr boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.nutrition_logs_phase2 (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  logged_date date not null default current_date,
  meal_slot text not null default 'lunch' check (meal_slot in ('breakfast', 'lunch', 'snack', 'dinner')),
  source text not null check (source in ('argenfoods_base', 'usda_base', 'open_food_facts_ar', 'open_food_facts', 'usda_api', 'custom')),
  external_id text,
  brand text,
  food_name text not null,
  portion_label text not null default '100 g',
  grams numeric(6,1) not null check (grams > 0),
  kcal int not null check (kcal >= 0),
  protein_g numeric(5,1) not null check (protein_g >= 0),
  carbs_g numeric(5,1) not null check (carbs_g >= 0),
  fat_g numeric(5,1) not null check (fat_g >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  logged_date date not null default current_date,
  amount_ml int not null default 0 check (amount_ml >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, logged_date)
);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.user_state_snapshots enable row level security;
alter table public.duo_shared_rooms enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.tasks enable row level security;
alter table public.duo_links enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.body_metrics_phase2 enable row level security;
alter table public.gym_exercises enable row level security;
alter table public.gym_sets enable row level security;
alter table public.nutrition_logs_phase2 enable row level security;
alter table public.water_logs enable row level security;

-- Anti-abuse payload size & format constraints (idempotent for Free Tier 500MB safety)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_state_snapshots_payload_size_chk'
  ) then
    alter table public.user_state_snapshots
      add constraint user_state_snapshots_payload_size_chk
      check (octet_length(state_payload::text) <= 262144);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'duo_shared_rooms_code_fmt_chk'
  ) then
    alter table public.duo_shared_rooms
      add constraint duo_shared_rooms_code_fmt_chk
      check (room_code ~ '^MOB-[A-Z0-9]{4,8}$');
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'duo_shared_rooms_payload_size_chk'
  ) then
    alter table public.duo_shared_rooms
      add constraint duo_shared_rooms_payload_size_chk
      check (octet_length(summary_payload::text) <= 8192);
  end if;
end $$;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own state snapshot" on public.user_state_snapshots;
create policy "Users manage own state snapshot" on public.user_state_snapshots for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Authenticated users collaborate in duo rooms" on public.duo_shared_rooms;
drop policy if exists "Authenticated users read duo rooms" on public.duo_shared_rooms;
drop policy if exists "Authenticated users write own duo room updates" on public.duo_shared_rooms;
create policy "Authenticated users read duo rooms" on public.duo_shared_rooms
  for select to authenticated
  using (room_code ~ '^MOB-[A-Z0-9]{4,8}$');
create policy "Authenticated users write own duo room updates" on public.duo_shared_rooms
  for insert to authenticated
  with check (auth.uid() = updated_by and room_code ~ '^MOB-[A-Z0-9]{4,8}$');
drop policy if exists "Authenticated users update duo rooms" on public.duo_shared_rooms;
create policy "Authenticated users update duo rooms" on public.duo_shared_rooms
  for update to authenticated
  using (room_code ~ '^MOB-[A-Z0-9]{4,8}$')
  with check (auth.uid() = updated_by and room_code ~ '^MOB-[A-Z0-9]{4,8}$');

drop policy if exists "Users manage own habits" on public.habits;
create policy "Users manage own habits" on public.habits for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own habit logs" on public.habit_logs;
create policy "Users manage own habit logs" on public.habit_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own tasks" on public.tasks;
create policy "Users manage own tasks" on public.tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Duo participants manage own links" on public.duo_links;
create policy "Duo participants manage own links" on public.duo_links
  for all to authenticated
  using (auth.uid() = user_a or auth.uid() = user_b)
  with check (auth.uid() = user_a or auth.uid() = user_b);

drop policy if exists "Crew members read their crews" on public.crews;
create policy "Crew members read their crews" on public.crews
  for select to authenticated
  using (
    exists (
      select 1 from public.crew_members cm
      where cm.crew_id = id and cm.user_id = auth.uid()
    )
  );

drop policy if exists "Authenticated users create crews" on public.crews;
create policy "Authenticated users create crews" on public.crews
  for insert to authenticated
  with check (auth.uid() is not null);

drop policy if exists "Users manage own crew membership" on public.crew_members;
create policy "Users manage own crew membership" on public.crew_members
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own body metrics" on public.body_metrics_phase2;
create policy "Users manage own body metrics" on public.body_metrics_phase2 for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own gym exercises" on public.gym_exercises;
create policy "Users manage own gym exercises" on public.gym_exercises for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own gym sets" on public.gym_sets;
create policy "Users manage own gym sets" on public.gym_sets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own nutrition logs" on public.nutrition_logs_phase2;
create policy "Users manage own nutrition logs" on public.nutrition_logs_phase2 for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own water logs" on public.water_logs;
create policy "Users manage own water logs" on public.water_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'duo_shared_rooms'
  ) then
    alter publication supabase_realtime add table public.duo_shared_rooms;
  end if;
exception when others then
  -- Safe fallback if publication is managed differently in custom setups
  null;
end $$;
