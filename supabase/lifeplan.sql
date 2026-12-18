begin;

create table public.lifeplan_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null check (revision > 0),
  plan json not null check (json_typeof(plan) = 'object')
);

alter table public.lifeplan_state enable row level security;
revoke all on public.lifeplan_state from anon, authenticated;
grant select, insert on public.lifeplan_state to authenticated;
grant update (revision, plan) on public.lifeplan_state to authenticated;

create policy "Read own Lifeplan" on public.lifeplan_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own Lifeplan" on public.lifeplan_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own Lifeplan" on public.lifeplan_state
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
