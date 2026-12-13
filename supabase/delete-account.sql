-- Account deletion from inside the game (Apple requires it for any app where
-- players can make an account). Run once in the Supabase SQL Editor.
--
-- delete_my_account() deletes the signed-in player's own account. Every table
-- that belongs to a player is set to follow (on delete cascade): the cloud
-- save, the Arena dragon and its battles, tournament entries and event
-- scores. Feedback stays, without the link to the player (on delete set null).
-- A player can only ever delete themselves: the function uses auth.uid().

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
