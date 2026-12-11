-- Isekai Dragons: in-game feedback (the short "how does this feel?" prompts
-- and the Settings feedback form). Paste this whole file into the Supabase SQL
-- editor (Dashboard > SQL Editor > New query) and press Run. Safe to run again.
--
-- Players can only add rows, never read them: read the answers in the
-- Dashboard (Table Editor > feedback), or with the summary query at the end.

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  prompt text not null check (char_length(prompt) between 1 and 40),
  answer text not null default '' check (char_length(answer) <= 40),
  note text not null default '' check (char_length(note) <= 500),
  -- Where the player was: stage, form tier, minutes played, app version, platform.
  context jsonb not null default '{}'::jsonb check (pg_column_size(context) < 2000),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

drop policy if exists "players add feedback" on public.feedback;
create policy "players add feedback" on public.feedback
  for insert to authenticated with check (user_id = auth.uid());

grant insert on public.feedback to authenticated;

-- Summary (run on its own when you want to read the answers):
--   select prompt, answer, count(*) from public.feedback group by 1, 2 order by 1, 3 desc;
--   select created_at, prompt, answer, note, context from public.feedback where note <> '' order by created_at desc;
