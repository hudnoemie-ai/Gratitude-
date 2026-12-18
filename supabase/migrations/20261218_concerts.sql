-- Concerts & événements : nouveau type de liste + dates prises par les proches.
-- Règle de surprise : la personne dont c'est la liste (et la personne « avec… » sauf « La prévenir ») ne voit jamais une date prise.

alter table public.lists add column if not exists kind text not null default 'gifts';
do $$ begin
  alter table public.lists add constraint lists_kind_check check (kind in ('gifts', 'concerts'));
exception when duplicate_object then null; end $$;

create or replace function public.is_concert_item(iid uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from items i join lists l on l.id = i.list_id where i.id = iid and l.kind = 'concerts');
$$;

create table if not exists public.concert_dates (
  item_id uuid not null references public.items(id) on delete cascade,
  tm_id text not null check (char_length(tm_id) between 1 and 80),
  taken_by uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  places smallint not null default 1 check (places in (1, 2)),
  with_user_id uuid references public.profiles(id) on delete set null,
  notify_with boolean not null default false,
  name text not null check (char_length(name) between 1 and 200),
  venue text check (venue is null or char_length(venue) <= 200),
  city text check (city is null or char_length(city) <= 120),
  starts_at timestamptz,
  url text check (url is null or char_length(url) <= 600),
  created_at timestamptz not null default now(),
  primary key (item_id, tm_id)
);
alter table public.concert_dates enable row level security;

drop policy if exists cd_select on public.concert_dates;
create policy cd_select on public.concert_dates for select using (
  taken_by = (select auth.uid())
  or (
    can_view_list(item_list_id(item_id))
    and not hides_reservations(item_list_id(item_id))
    and (with_user_id is distinct from (select auth.uid()) or notify_with)
  )
);

drop policy if exists cd_insert on public.concert_dates;
create policy cd_insert on public.concert_dates for insert with check (
  taken_by = (select auth.uid())
  and is_concert_item(item_id)
  and can_view_list(item_list_id(item_id))
  and not hides_reservations(item_list_id(item_id))
  and (with_user_id is null or shares_group_with(with_user_id))
);

drop policy if exists cd_delete on public.concert_dates;
create policy cd_delete on public.concert_dates for delete using (taken_by = (select auth.uid()));

create index if not exists concert_dates_item_idx on public.concert_dates (item_id);

-- Notifications : les invités de la liste sont prévenus ; la personne « avec… » seulement si « La prévenir » est coché.
create or replace function public.notify_new_concert_date() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_list uuid; v_for text; v_actor text; v_owner uuid; v_forname text;
begin
  select i.list_id into v_list from items i where i.id = new.item_id;
  if v_list is null then return new; end if;
  select l.owner_id, l.for_name, coalesce(l.for_name, p.first_name) into v_owner, v_forname, v_for
    from lists l left join profiles p on p.id = coalesce(l.for_user_id, l.owner_id) where l.id = v_list;
  select coalesce(first_name, 'Quelqu’un') into v_actor from profiles where id = new.taken_by;
  insert into notifications (user_id, kind, title, list_id, item_id)
  select u, 'res', coalesce(v_actor, 'Quelqu’un') || ' a pris une date de concert pour ' || coalesce(v_for, 'un proche'), v_list, new.item_id
  from (select a u from list_audience(v_list) a union select v_owner where v_forname is not null) x
  where u <> new.taken_by
    and (new.with_user_id is null or u <> new.with_user_id)
    and not exists (select 1 from notifications n where n.user_id = u and n.kind = 'res' and n.list_id = v_list and n.created_at > now() - interval '2 minutes');
  if new.with_user_id is not null and new.notify_with and new.with_user_id <> new.taken_by then
    insert into notifications (user_id, kind, title)
    values (new.with_user_id, 'res', coalesce(v_actor, 'Quelqu’un') || ' t’a réservé une sortie : ' || left(new.name, 80));
  end if;
  return new;
exception when others then return new;
end $$;

drop trigger if exists concert_dates_notify on public.concert_dates;
create trigger concert_dates_notify after insert on public.concert_dates for each row execute function public.notify_new_concert_date();

revoke all on function public.is_concert_item(uuid) from public, anon;
grant execute on function public.is_concert_item(uuid) to authenticated;
revoke all on function public.notify_new_concert_date() from public, anon, authenticated;
