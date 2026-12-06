-- Cagnotte sur proposition + notifications dans l'appli (sans spoiler)
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  list_id uuid references public.lists(id) on delete cascade,
  item_id uuid references public.items(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy notif_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notif_update on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notif_delete on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

create table public.pots (
  item_id uuid primary key references public.items(id) on delete cascade,
  by_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  deadline date,
  state text not null default 'open' check (state in ('open','closed')),
  created_at timestamptz not null default now()
);
alter table public.pots enable row level security;
create policy pots_select on public.pots for select to authenticated
  using (can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));

create table public.pot_declines (
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (item_id, user_id)
);
alter table public.pot_declines enable row level security;
create policy pd_select on public.pot_declines for select to authenticated using (user_id = (select auth.uid()));
create policy pd_insert on public.pot_declines for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
create policy pd_delete on public.pot_declines for delete to authenticated using (user_id = (select auth.uid()));

-- qui est concerné par une liste (hors propriétaire d'une liste « pour moi » et hors personne concernée)
create or replace function public.list_audience(lid uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct u from (
    select gm.user_id u from list_groups lg join group_members gm on gm.group_id = lg.group_id where lg.list_id = lid
    union select v.user_id from list_viewers v where v.list_id = lid
    union select l.owner_id from lists l where l.id = lid and l.for_user_id is not null
  ) a
  where u not in (select coalesce(l.for_user_id, l.owner_id) from lists l where l.id = lid)
    and (select visibility from lists where id = lid) <> 'private';
$$;
revoke all on function public.list_audience(uuid) from public, anon, authenticated;

create or replace function public.propose_pot(p_item uuid, p_deadline date) returns void
language plpgsql security definer set search_path = public as $$
declare v_list uuid := item_list_id(p_item); v_title text; v_for text;
begin
  if not (can_view_list(v_list) and not hides_reservations(v_list)) then raise exception 'forbidden'; end if;
  if exists (select 1 from reservations where item_id = p_item) then raise exception 'already_reserved'; end if;
  if exists (select 1 from pots where item_id = p_item and state = 'open') then raise exception 'pot_exists'; end if;
  delete from pots where item_id = p_item;
  insert into pots (item_id, by_user, deadline) values (p_item, auth.uid(), p_deadline);
  select i.title, p.first_name into v_title, v_for from items i join lists l on l.id = i.list_id
    join profiles p on p.id = coalesce(l.for_user_id, l.owner_id) where i.id = p_item;
  insert into notifications (user_id, kind, title, list_id, item_id)
    select u, 'pot', 'Proposition de cagnotte : ' || v_title || ', pour ' || v_for, v_list, p_item
    from list_audience(v_list) u where u <> auth.uid();
end $$;
revoke all on function public.propose_pot(uuid, date) from public, anon;
grant execute on function public.propose_pot(uuid, date) to authenticated;

create or replace function public.close_pot(p_item uuid) returns void
language sql security definer set search_path = public as $$
  update pots set state = 'closed' where item_id = p_item and by_user = auth.uid();
$$;
revoke all on function public.close_pot(uuid) from public, anon;
grant execute on function public.close_pot(uuid) to authenticated;

create or replace function public.pot_decline_count(p_item uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when can_view_list(item_list_id(p_item)) and not hides_reservations(item_list_id(p_item))
    then (select count(*)::int from pot_declines where item_id = p_item) else 0 end;
$$;
revoke all on function public.pot_decline_count(uuid) from public, anon;
grant execute on function public.pot_decline_count(uuid) to authenticated;

-- un seul rappel par cagnotte, créé à l'ouverture de l'appli (J-2 ou moins)
create or replace function public.pot_reminders() returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, list_id, item_id)
  select auth.uid(), 'pot_reminder', 'Dernier rappel : cagnotte pour ' || i.title, i.list_id, i.id
  from pots pt join items i on i.id = pt.item_id
  where pt.state = 'open' and pt.deadline between current_date and current_date + 2
    and pt.by_user <> auth.uid()
    and can_view_list(i.list_id) and not hides_reservations(i.list_id)
    and not exists (select 1 from contributions c where c.item_id = i.id and c.user_id = auth.uid())
    and not exists (select 1 from pot_declines d where d.item_id = i.id and d.user_id = auth.uid())
    and not exists (select 1 from notifications n where n.user_id = auth.uid() and n.kind = 'pot_reminder' and n.item_id = i.id);
$$;
revoke all on function public.pot_reminders() from public, anon;
grant execute on function public.pot_reminders() to authenticated;

-- une cagnotte ouverte : pas de réservation en solo, et on ne participe qu'à une cagnotte ouverte
drop policy res_insert on public.reservations;
create policy res_insert on public.reservations for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id))
    and not exists (select 1 from pots where pots.item_id = reservations.item_id and state = 'open'));
drop policy contrib_insert on public.contributions;
create policy contrib_insert on public.contributions for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id))
    and exists (select 1 from pots where pots.item_id = contributions.item_id and state = 'open'));

-- nouvelle idée : une notification par liste tant que la précédente n'est pas lue, jamais de détail sur les réservations
create or replace function public.notify_new_item() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_for text;
begin
  select p.first_name into v_for from lists l join profiles p on p.id = coalesce(l.for_user_id, l.owner_id) where l.id = new.list_id;
  insert into notifications (user_id, kind, title, list_id, item_id)
  select u, 'idea', 'Nouvelle idée dans la liste de ' || v_for, new.list_id, new.id
  from list_audience(new.list_id) u
  where u <> auth.uid()
    and not exists (select 1 from notifications n where n.user_id = u and n.kind = 'idea' and n.list_id = new.list_id and n.read_at is null);
  return new;
end $$;
revoke all on function public.notify_new_item() from public, anon, authenticated;
create trigger items_notify after insert on public.items for each row execute function public.notify_new_item();
