-- Listes visibles dans plusieurs groupes, « liste pour quelqu'un » et taille de tuile
alter table public.lists add column for_user_id uuid references public.profiles(id) on delete set null;
alter table public.lists add column tile text not null default 'm' check (tile in ('s','m','l'));
create table public.list_groups (
  list_id uuid not null references public.lists(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  primary key (list_id, group_id)
);
create index list_groups_group_idx on public.list_groups (group_id);
insert into public.list_groups (list_id, group_id) select id, group_id from public.lists where group_id is not null on conflict do nothing;
alter table public.list_groups enable row level security;
create or replace function public.can_view_list(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from lists l
    where l.id = lid
      and (l.for_user_id is null or l.for_user_id <> auth.uid())
      and (
        l.owner_id = auth.uid()
        or (l.visibility = 'group' and l.group_id is not null and is_group_member(l.group_id))
        or (l.visibility = 'group' and exists (
              select 1 from list_groups lg join group_members gm on gm.group_id = lg.group_id
              where lg.list_id = l.id and gm.user_id = auth.uid()))
        or (l.visibility = 'restricted' and exists (
              select 1 from list_viewers v where v.list_id = l.id and v.user_id = auth.uid()))
      )
  );
$$;
create or replace function public.hides_reservations(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from lists where id = lid and owner_id = auth.uid() and for_user_id is null);
$$;
revoke all on function public.hides_reservations(uuid) from public, anon;
grant execute on function public.hides_reservations(uuid) to authenticated;
drop policy res_select on public.reservations;
drop policy res_insert on public.reservations;
create policy res_select on public.reservations for select to authenticated
  using (can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
create policy res_insert on public.reservations for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
drop policy contrib_select on public.contributions;
drop policy contrib_insert on public.contributions;
create policy contrib_select on public.contributions for select to authenticated
  using (can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
create policy contrib_insert on public.contributions for insert to authenticated
  with check (user_id = (select auth.uid()) and can_view_list(item_list_id(item_id)) and not hides_reservations(item_list_id(item_id)));
drop policy lists_insert on public.lists;
drop policy lists_update on public.lists;
create policy lists_insert on public.lists for insert to authenticated
  with check (owner_id = (select auth.uid()) and (for_user_id is null or shares_group_with(for_user_id)));
create policy lists_update on public.lists for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and (for_user_id is null or shares_group_with(for_user_id)));
create policy lg_select on public.list_groups for select to authenticated using (can_view_list(list_id) or is_list_owner(list_id));
create policy lg_insert on public.list_groups for insert to authenticated with check (is_list_owner(list_id) and is_group_member(group_id));
create policy lg_delete on public.list_groups for delete to authenticated using (is_list_owner(list_id));
