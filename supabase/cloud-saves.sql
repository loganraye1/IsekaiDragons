-- Isekai Dragons: cloud saves. Paste this whole file into the Supabase SQL
-- editor (Dashboard > SQL Editor > New query) and press Run. Safe to run again.
--
-- For email + password accounts, also turn off "Confirm email":
-- Dashboard > Authentication > Sign In / Providers > Email > Confirm email.
-- (Supabase's built-in email only reaches your own team; with confirmations on,
-- players could never finish adding an email.)

-- One row per player: their latest save. `revision` goes up by one on every
-- upload; a device only overwrites the revision it last saw, so two devices
-- can never silently overwrite each other.
create table if not exists public.cloud_saves (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  save jsonb not null check (pg_column_size(save) < 1000000),
  revision integer not null default 1 check (revision >= 1),
  summary jsonb not null default '{}'::jsonb check (pg_column_size(summary) < 4000),
  device text not null default '' check (char_length(device) <= 40),
  updated_at timestamptz not null default now()
);

alter table public.cloud_saves enable row level security;

drop policy if exists "players read their own save" on public.cloud_saves;
create policy "players read their own save" on public.cloud_saves
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "players create their own save" on public.cloud_saves;
create policy "players create their own save" on public.cloud_saves
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "players update their own save" on public.cloud_saves;
create policy "players update their own save" on public.cloud_saves
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.cloud_saves to authenticated;
