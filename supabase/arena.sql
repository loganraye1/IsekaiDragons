-- Isekai Dragons: the Arena's tables. Paste this whole file into the Supabase
-- SQL editor (Dashboard > SQL Editor > New query) and press Run. It is safe to
-- run again.
--
-- Also turn on anonymous sign-ins: Dashboard > Authentication > Sign In /
-- Providers > "Allow anonymous sign-ins".

-- One row per player: their defending dragon and arena record.
create table if not exists public.arena_dragons (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  snapshot jsonb not null check (pg_column_size(snapshot) < 8000),
  power double precision not null default 0,
  trophies integer not null default 100 check (trophies between 0 and 100000),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  updated_at timestamptz not null default now()
);
create index if not exists arena_dragons_trophies on public.arena_dragons (trophies);
create index if not exists arena_dragons_updated on public.arena_dragons (updated_at desc);

alter table public.arena_dragons enable row level security;

drop policy if exists "arena dragons are public to players" on public.arena_dragons;
create policy "arena dragons are public to players" on public.arena_dragons
  for select to authenticated using (true);

drop policy if exists "players add their own dragon" on public.arena_dragons;
create policy "players add their own dragon" on public.arena_dragons
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "players update their own dragon" on public.arena_dragons;
create policy "players update their own dragon" on public.arena_dragons
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- One row per fight, so defenders can see and replay who attacked them.
create table if not exists public.arena_battles (
  id bigserial primary key,
  attacker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  defender uuid not null references auth.users (id) on delete cascade,
  attacker_name text not null check (char_length(attacker_name) between 1 and 40),
  attacker_won boolean not null,
  seed bigint not null,
  attacker_snapshot jsonb not null check (pg_column_size(attacker_snapshot) < 8000),
  defender_snapshot jsonb not null check (pg_column_size(defender_snapshot) < 8000),
  created_at timestamptz not null default now()
);
create index if not exists arena_battles_defender on public.arena_battles (defender, created_at desc);

alter table public.arena_battles enable row level security;

drop policy if exists "players see their own fights" on public.arena_battles;
create policy "players see their own fights" on public.arena_battles
  for select to authenticated using (defender = auth.uid() or attacker = auth.uid());

drop policy if exists "players log fights they start" on public.arena_battles;
create policy "players log fights they start" on public.arena_battles
  for insert to authenticated with check (attacker = auth.uid() and defender <> auth.uid());

-- Table access for signed-in players (newer projects don't grant it by
-- default). Row-level security above still decides which rows they touch.
grant select, insert, update on public.arena_dragons to authenticated;
grant select, insert on public.arena_battles to authenticated;
grant usage, select on sequence public.arena_battles_id_seq to authenticated;

-- Keep the fight log from growing forever: anything older than 30 days can go.
-- (Optional: schedule this with pg_cron, or run it now and then.)
-- delete from public.arena_battles where created_at < now() - interval '30 days';
