-- Create or replace set_wallets_updated_at() with pinned search_path, ensure
-- trigger exists, and enforce WITH CHECK on wallets UPDATE RLS policy.

create or replace function public.set_wallets_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at
  before update on public.wallets
  for each row
  execute function public.set_wallets_updated_at();

drop policy if exists "Users can update their own wallets" on public.wallets;
create policy "Users can update their own wallets"
  on public.wallets for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
