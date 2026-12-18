-- Surnom privé d'un groupe : visible uniquement par la personne qui l'a choisi.
create table if not exists public.group_aliases (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  alias text not null check (char_length(alias) between 1 and 60),
  updated_at timestamptz not null default now(),
  primary key (user_id, group_id)
);
alter table public.group_aliases enable row level security;
create policy ga_select on public.group_aliases for select using (user_id = auth.uid());
create policy ga_insert on public.group_aliases for insert with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy ga_update on public.group_aliases for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ga_delete on public.group_aliases for delete using (user_id = auth.uid());
