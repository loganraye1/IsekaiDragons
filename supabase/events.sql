-- Isekai Dragons: seasonal event leaderboard (deepest stage this month).
-- Run AFTER arena.sql. Paste this whole file into the Supabase SQL editor and
-- press Run. Safe to run again. The events themselves need no server: their
-- calendar is built into the game.

create table if not exists public.event_scores (
  event text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  element text not null default 'fire',
  stage integer not null default 0 check (stage between 0 and 10000),
  updated_at timestamptz not null default now(),
  primary key (event, user_id)
);
create index if not exists event_scores_top on public.event_scores (event, stage desc);

alter table public.event_scores enable row level security;
drop policy if exists "event scores are public to players" on public.event_scores;
create policy "event scores are public to players" on public.event_scores for select to authenticated using (true);
grant select on public.event_scores to authenticated;

-- Report your deepest stage in this month's event (only ever goes up).
create or replace function public.event_submit(p_event text, p_name text, p_element text, p_stage integer) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_event is distinct from to_char(now() at time zone 'utc', '"E"YYYY-MM') then raise exception 'That event has ended'; end if;
  insert into event_scores (event, user_id, name, element, stage)
  values (p_event, uid, left(coalesce(nullif(p_name, ''), 'Dragon'), 40), left(coalesce(p_element, 'fire'), 10), greatest(0, least(p_stage, 10000)))
  on conflict (event, user_id) do update set name = excluded.name, element = excluded.element,
    stage = greatest(event_scores.stage, excluded.stage), updated_at = now();
end $$;

revoke execute on function public.event_submit(text, text, text, integer) from public, anon;
grant execute on function public.event_submit(text, text, text, integer) to authenticated;
