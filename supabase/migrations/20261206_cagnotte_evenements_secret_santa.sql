-- Cagnotte : une participation par personne et par cadeau, cachée au propriétaire de la liste
create table public.contributions (
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0 and amount <= 100000),
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
alter table public.contributions enable row level security;
create policy contrib_select on public.contributions for select to authenticated
  using (can_view_list(item_list_id(item_id)) and not is_list_owner(item_list_id(item_id)));
create policy contrib_insert on public.contributions for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not is_list_owner(item_list_id(item_id)));
create policy contrib_update on public.contributions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy contrib_delete on public.contributions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Événements ajoutés à la main (Noël et anniversaires sont calculés par l'appli)
create table public.events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  event_date date not null,
  created_at timestamptz not null default now()
);
create index events_group_idx on public.events (group_id);
alter table public.events enable row level security;
create policy ev_select on public.events for select to authenticated
  using (created_by = (select auth.uid()) or (group_id is not null and is_group_member(group_id)));
create policy ev_insert on public.events for insert to authenticated
  with check (created_by = (select auth.uid()) and (group_id is null or is_group_member(group_id)));
create policy ev_delete on public.events for delete to authenticated
  using (created_by = (select auth.uid()) or (group_id is not null and is_group_owner(group_id)));

-- Secret Santa : tirage côté serveur, chacun ne peut lire que sa propre ligne
create table public.secret_santa (
  group_id uuid not null references public.groups(id) on delete cascade,
  year int not null,
  giver_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  primary key (group_id, year, giver_id)
);
alter table public.secret_santa enable row level security;
create policy ss_select on public.secret_santa for select to authenticated using (giver_id = (select auth.uid()));

create or replace function public.draw_secret_santa(p_group uuid, p_year int default (extract(year from now()))::int)
returns int language plpgsql security definer set search_path = public as $$
declare ids uuid[]; sh uuid[]; n int; i int; ok boolean; tries int := 0;
begin
  if not exists (select 1 from groups where id = p_group and owner_id = auth.uid()) then raise exception 'not_owner'; end if;
  select array_agg(user_id order by user_id) into ids from group_members where group_id = p_group;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then raise exception 'too_few'; end if;
  loop
    tries := tries + 1;
    select array_agg(x order by random()) into sh from unnest(ids) x;
    ok := true;
    for i in 1..n loop if sh[i] = ids[i] then ok := false; exit; end if; end loop;
    exit when ok or tries > 200;
  end loop;
  if not ok then raise exception 'draw_failed'; end if;
  delete from secret_santa where group_id = p_group and year = p_year;
  for i in 1..n loop insert into secret_santa (group_id, year, giver_id, receiver_id) values (p_group, p_year, ids[i], sh[i]); end loop;
  return n;
end $$;
revoke all on function public.draw_secret_santa(uuid, int) from public, anon;
grant execute on function public.draw_secret_santa(uuid, int) to authenticated;
