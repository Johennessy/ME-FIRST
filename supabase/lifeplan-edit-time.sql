alter table public.lifeplan_state
  add column edited_at timestamptz not null default now();
grant update (edited_at) on public.lifeplan_state to authenticated;
