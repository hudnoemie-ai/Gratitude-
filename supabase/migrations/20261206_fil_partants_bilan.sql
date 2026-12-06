-- Fil de discussion par cadeau (caché au propriétaire / à la personne concernée), « partant(e) » et bilan
create table public.item_messages (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index item_messages_item_idx on public.item_messages (item_id, created_at);
alter table public.item_messages enable row level security;
create policy im_select on public.item_messages for select to authenticated
  using (can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
create policy im_insert on public.item_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
create policy im_delete on public.item_messages for delete to authenticated using (user_id = (select auth.uid()));
alter publication supabase_realtime add table public.item_messages;

create table public.pot_partants (
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (item_id, user_id)
);
alter table public.pot_partants enable row level security;
create policy pp_select on public.pot_partants for select to authenticated
  using (can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
create policy pp_insert on public.pot_partants for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
create policy pp_delete on public.pot_partants for delete to authenticated using (user_id = (select auth.uid()));

alter table public.gift_history add column price numeric(10,2) check (price is null or price >= 0);
alter table public.gift_history add column occasion text;
