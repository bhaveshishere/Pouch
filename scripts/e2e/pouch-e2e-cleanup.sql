-- Removes the throwaway account the production end-to-end harness creates.
--
-- The harness reaches Supabase over PostgREST with the project's publishable
-- key, which carries the `anon` role. That role has no table privileges, so
-- the only thing it can do is call this procedure — and this procedure
-- refuses to touch anything outside the harness's own namespace.
--
-- Run it once against the project database:
--
--   psql "$DATABASE_URL" -f scripts/e2e/pouch-e2e-cleanup.sql

create or replace function public.pouch_e2e_cleanup(p_owner_name text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer := 0;
begin
  if p_owner_name is null or p_owner_name !~ '^Arena E2E ' then
    raise exception 'refusing to clean up %', coalesce(p_owner_name, 'null');
  end if;

  -- sessions and transactions cascade from users.
  delete from users where owner_name = p_owner_name;
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.pouch_e2e_cleanup(text) from public;
grant execute on function public.pouch_e2e_cleanup(text) to anon, authenticated;
