-- Isekai Dragons: Arena seasons (a weekly ladder) and the biweekly tournament.
-- Run AFTER arena.sql. Paste this whole file into the Supabase SQL editor and
-- press Run. Safe to run again.
--
-- From here on trophies live on the server: players can read every dragon, but
-- all writes go through the functions below (they use the server's numbers,
-- move both the attacker's and the defender's trophies, and cap fights a day).
-- Fight results still come from the players' phones.

-- ---------- The weekly ladder ----------

alter table public.arena_dragons add column if not exists season text not null default '';
alter table public.arena_dragons add column if not exists last_season text;
alter table public.arena_dragons add column if not exists last_season_trophies integer;
alter table public.arena_battles add column if not exists attacker_delta integer not null default 0;
alter table public.arena_battles add column if not exists defender_delta integer not null default 0;
create index if not exists arena_dragons_season on public.arena_dragons (season, trophies desc);

-- Writes only through the functions below.
revoke insert, update on public.arena_dragons from authenticated;
revoke insert on public.arena_battles from authenticated;
drop policy if exists "players add their own dragon" on public.arena_dragons;
drop policy if exists "players update their own dragon" on public.arena_dragons;
drop policy if exists "players log fights they start" on public.arena_battles;

-- This week's season, e.g. 2026-W50 (ISO weeks start on Monday, UTC).
create or replace function public.arena_season() returns text
language sql stable set search_path = public as $$
  select to_char(now() at time zone 'utc', 'IYYY-"W"IW');
$$;

-- A new week: remember last week's trophies, then the soft reset (anything
-- above the starting 100 is halved; below it, back to 100).
create or replace function public.arena_roll(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cur text := arena_season(); r record;
begin
  select season, trophies into r from arena_dragons where id = p for update;
  if found and r.season is distinct from cur then
    update arena_dragons set
      last_season = nullif(r.season, ''),
      last_season_trophies = case when r.season <> '' then r.trophies end,
      trophies = case when r.trophies > 100 then 100 + (r.trophies - 100) / 2 else 100 end,
      season = cur, wins = 0, losses = 0
    where id = p;
  end if;
end $$;

-- Put up (or refresh) your defending dragon; returns your record.
create or replace function public.arena_sync(p_name text, p_snapshot jsonb, p_power double precision) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r arena_dragons;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from arena_dragons where id = uid) then
    insert into arena_dragons (id, name, snapshot, power, trophies, season)
    values (uid, left(p_name, 40), p_snapshot, coalesce(p_power, 0), 100, arena_season());
  else
    perform arena_roll(uid);
    update arena_dragons set name = left(p_name, 40), snapshot = p_snapshot, power = coalesce(p_power, 0), updated_at = now() where id = uid;
  end if;
  select * into r from arena_dragons where id = uid;
  return json_build_object('trophies', r.trophies, 'wins', r.wins, 'losses', r.losses, 'season', r.season,
    'last_season', r.last_season, 'last_season_trophies', r.last_season_trophies);
end $$;

-- Record a fight you started: Elo from the server's trophies, the defender
-- moves half as much, at most 30 fights a day.
create or replace function public.arena_record_fight(p_defender uuid, p_won boolean, p_seed bigint, p_attacker_snapshot jsonb, p_defender_snapshot jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); a arena_dragons; d arena_dragons; e double precision; win int; loss int; da int; dd int; n int;
begin
  if uid is null or p_defender is null or p_defender = uid then raise exception 'Not a fight'; end if;
  select count(*) into n from arena_battles where attacker = uid and created_at > now() - interval '1 day';
  if n >= 30 then raise exception 'Daily Arena limit reached (30 fights)'; end if;
  perform arena_roll(uid);
  perform arena_roll(p_defender);
  select * into a from arena_dragons where id = uid for update;
  if not found then raise exception 'Put up your dragon first'; end if;
  select * into d from arena_dragons where id = p_defender for update;
  if not found then raise exception 'That dragon has left the Arena'; end if;
  e := 1 / (1 + power(10, (d.trophies - a.trophies) / 400.0));
  win := greatest(4, round(32 * (1 - e))::int);
  loss := greatest(2, round(32 * e)::int);
  if p_won then
    da := win; dd := -least(d.trophies, round(win / 2.0)::int);
  else
    da := -least(a.trophies, loss); dd := round(loss / 2.0)::int;
  end if;
  update arena_dragons set trophies = trophies + da, wins = wins + p_won::int, losses = losses + (not p_won)::int where id = uid;
  update arena_dragons set trophies = trophies + dd where id = p_defender;
  insert into arena_battles (attacker, defender, attacker_name, attacker_won, seed, attacker_snapshot, defender_snapshot, attacker_delta, defender_delta)
  values (uid, p_defender, left(coalesce(p_attacker_snapshot->>'name', 'Dragon'), 40), p_won, p_seed, p_attacker_snapshot, p_defender_snapshot, da, dd);
  return json_build_object('trophies', a.trophies + da, 'delta', da, 'defender_delta', dd);
end $$;

-- ---------- The biweekly tournament ----------
-- Every 14 days from Monday 2026-12-07 (UTC): sign up during the first week;
-- on day 7 players are sorted by power into brackets of 8 (then 4 and 2 for
-- the rest); round 1 opens on day 7, round 2 on day 9, round 3 on day 11.
-- Matches are played on the phones (seeded fights between the locked-in
-- snapshots) and reported here.

create table if not exists public.tournaments (
  id text primary key,
  seeded_at timestamptz,
  brackets integer not null default 0
);

create table if not exists public.tournament_entries (
  tournament text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  snapshot jsonb not null check (pg_column_size(snapshot) < 8000),
  power double precision not null default 0,
  created_at timestamptz not null default now(),
  primary key (tournament, user_id)
);

create table if not exists public.tournament_matches (
  id bigserial primary key,
  tournament text not null,
  bracket integer not null,
  round integer not null,
  slot integer not null,
  a uuid,
  b uuid,
  winner uuid,
  unique (tournament, bracket, round, slot)
);

alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.tournament_matches enable row level security;
drop policy if exists "tournaments are public to players" on public.tournaments;
create policy "tournaments are public to players" on public.tournaments for select to authenticated using (true);
drop policy if exists "entries are public to players" on public.tournament_entries;
create policy "entries are public to players" on public.tournament_entries for select to authenticated using (true);
drop policy if exists "matches are public to players" on public.tournament_matches;
create policy "matches are public to players" on public.tournament_matches for select to authenticated using (true);
grant select on public.tournaments, public.tournament_entries, public.tournament_matches to authenticated;

-- The current tournament: its id, when it started, when brackets begin.
create or replace function public.tournament_current() returns json
language plpgsql stable set search_path = public as $$
declare t0 timestamptz := '2026-12-07 00:00:00+00'; k int; s timestamptz;
begin
  k := floor(extract(epoch from (now() - t0)) / (14 * 86400));
  s := t0 + make_interval(days => 14 * k);
  return json_build_object('id', 'T' || to_char(s at time zone 'utc', 'YYYY-MM-DD'), 'starts_at', s, 'bracket_at', s + interval '7 days', 'now', now());
end $$;

-- Sign up (or refresh your locked-in dragon) while sign-ups are open.
create or replace function public.tournament_join(p_name text, p_snapshot jsonb, p_power double precision) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t json := tournament_current();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if now() >= (t->>'bracket_at')::timestamptz then raise exception 'Sign-ups are closed: brackets have started'; end if;
  insert into tournament_entries (tournament, user_id, name, snapshot, power)
  values (t->>'id', uid, left(p_name, 40), p_snapshot, coalesce(p_power, 0))
  on conflict (tournament, user_id) do update set name = excluded.name, snapshot = excluded.snapshot, power = excluded.power, created_at = now();
  return t;
end $$;

-- Make the brackets once sign-ups close (whoever asks first; later calls do nothing).
create or replace function public.tournament_seed() returns json
language plpgsql security definer set search_path = public as $$
declare t json := tournament_current(); tid text := t->>'id'; done timestamptz; players uuid[]; n int; i int := 1; b int := 0; size int; r int; rounds int; s int;
  order8 int[] := array[1, 8, 4, 5, 2, 7, 3, 6]; order4 int[] := array[1, 4, 2, 3]; order2 int[] := array[1, 2]; ord int[];
begin
  if now() < (t->>'bracket_at')::timestamptz then return t; end if;
  insert into tournaments (id) values (tid) on conflict (id) do nothing;
  select seeded_at into done from tournaments where id = tid for update;
  if done is not null then return t; end if;
  select array_agg(user_id order by power desc, created_at) into players from tournament_entries where tournament = tid;
  n := coalesce(array_length(players, 1), 0);
  while n - i + 1 >= 2 loop
    size := case when n - i + 1 >= 8 then 8 when n - i + 1 >= 4 then 4 else 2 end;
    ord := case size when 8 then order8 when 4 then order4 else order2 end;
    rounds := case size when 8 then 3 when 4 then 2 else 1 end;
    for s in 0 .. size / 2 - 1 loop
      insert into tournament_matches (tournament, bracket, round, slot, a, b)
      values (tid, b, 1, s, players[i - 1 + ord[2 * s + 1]], players[i - 1 + ord[2 * s + 2]]);
    end loop;
    for r in 2 .. rounds loop
      for s in 0 .. (size / power(2, r))::int - 1 loop
        insert into tournament_matches (tournament, bracket, round, slot) values (tid, b, r, s);
      end loop;
    end loop;
    i := i + size; b := b + 1;
  end loop;
  update tournaments set seeded_at = now(), brackets = b where id = tid;
  return t;
end $$;

-- Report a match's winner once its round has opened (the first report counts).
create or replace function public.tournament_report(p_match bigint, p_winner uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m tournament_matches; t json := tournament_current(); opens timestamptz;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into m from tournament_matches where id = p_match for update;
  if not found or m.tournament <> t->>'id' or m.winner is not null or m.a is null or m.b is null then return; end if;
  if p_winner is distinct from m.a and p_winner is distinct from m.b then raise exception 'Not a player in this match'; end if;
  opens := (t->>'bracket_at')::timestamptz + make_interval(days => 2 * (m.round - 1));
  if now() < opens then raise exception 'This round has not opened yet'; end if;
  update tournament_matches set winner = p_winner where id = p_match;
  if m.slot % 2 = 0 then
    update tournament_matches set a = p_winner where tournament = m.tournament and bracket = m.bracket and round = m.round + 1 and slot = m.slot / 2;
  else
    update tournament_matches set b = p_winner where tournament = m.tournament and bracket = m.bracket and round = m.round + 1 and slot = m.slot / 2;
  end if;
end $$;

revoke execute on function public.arena_roll(uuid) from public, anon, authenticated;
grant execute on function public.arena_season(), public.arena_sync(text, jsonb, double precision),
  public.arena_record_fight(uuid, boolean, bigint, jsonb, jsonb), public.tournament_current(),
  public.tournament_join(text, jsonb, double precision), public.tournament_seed(), public.tournament_report(bigint, uuid) to authenticated;
revoke execute on function public.arena_sync(text, jsonb, double precision), public.arena_record_fight(uuid, boolean, bigint, jsonb, jsonb),
  public.tournament_join(text, jsonb, double precision), public.tournament_seed(), public.tournament_report(bigint, uuid) from public, anon;
