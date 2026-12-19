-- Listes partagées (version 0.74) : une personne de l'appli peut être invitée à remplir ta liste avec toi.
-- Seul le propriétaire invite, supprime la liste ou change ses réglages. Les co-éditeurs ajoutent / modifient / suppriment des idées.

create table if not exists public.list_editors (
  list_id uuid not null references public.lists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  invited_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index if not exists list_editors_user on public.list_editors (user_id);
alter table public.list_editors enable row level security;

-- qui a ajouté l'idée
alter table public.items add column if not exists added_by uuid default auth.uid();

-- fonctions (security definer : évitent les boucles de règles)
create or replace function public.is_list_editor(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from list_editors e where e.list_id = lid and e.user_id = auth.uid() and e.status = 'accepted');
$$;
create or replace function public.can_edit_list(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_list_owner(lid) or is_list_editor(lid);
$$;
create or replace function public.can_share_list(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from lists where id = lid and owner_id = auth.uid() and for_user_id is null and for_name is null);
$$;
revoke execute on function public.is_list_editor(uuid), public.can_edit_list(uuid), public.can_share_list(uuid) from public, anon;
grant execute on function public.is_list_editor(uuid), public.can_edit_list(uuid), public.can_share_list(uuid) to authenticated;

-- voir la liste : les co-éditeurs (acceptés) la voient, même si elle est privée
create or replace function public.can_view_list(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from lists l
    where l.id = lid
      and (l.for_user_id is null or l.for_user_id <> auth.uid())
      and (
        l.owner_id = auth.uid()
        or exists (select 1 from list_editors e where e.list_id = l.id and e.user_id = auth.uid() and e.status = 'accepted')
        or (l.visibility = 'group' and l.group_id is not null and is_group_member(l.group_id))
        or (l.visibility = 'group' and exists (
              select 1 from list_groups lg join group_members gm on gm.group_id = lg.group_id
              where lg.list_id = l.id and gm.user_id = auth.uid()))
        or (l.visibility = 'restricted' and exists (
              select 1 from list_viewers v where v.list_id = l.id and v.user_id = auth.uid()))
      )
  );
$$;

-- règles de list_editors
drop policy if exists le_select on public.list_editors;
drop policy if exists le_insert on public.list_editors;
drop policy if exists le_update on public.list_editors;
drop policy if exists le_delete on public.list_editors;
create policy le_select on public.list_editors for select
  using (user_id = auth.uid() or is_list_owner(list_id) or is_list_editor(list_id));
create policy le_insert on public.list_editors for insert
  with check (can_share_list(list_id) and status = 'pending' and user_id <> auth.uid() and shares_group_with(user_id) and invited_by = auth.uid());
create policy le_update on public.list_editors for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and status = 'accepted');
create policy le_delete on public.list_editors for delete
  using (user_id = auth.uid() or is_list_owner(list_id));
-- la personne invitée ne peut changer que le statut
revoke update on public.list_editors from anon, authenticated;
grant update (status) on public.list_editors to authenticated;
grant select, insert, delete on public.list_editors to authenticated;

-- idées : propriétaire OU co-éditeur
drop policy if exists items_insert on public.items;
drop policy if exists items_update on public.items;
drop policy if exists items_delete on public.items;
create policy items_insert on public.items for insert with check (can_edit_list(list_id));
create policy items_update on public.items for update using (can_edit_list(list_id)) with check (can_edit_list(list_id));
create policy items_delete on public.items for delete using (can_edit_list(list_id));

drop policy if exists folders_insert on public.folders;
drop policy if exists folders_update on public.folders;
drop policy if exists folders_delete on public.folders;
create policy folders_insert on public.folders for insert with check (can_edit_list(list_id));
create policy folders_update on public.folders for update using (can_edit_list(list_id)) with check (can_edit_list(list_id));
create policy folders_delete on public.folders for delete using (can_edit_list(list_id));

-- notification d'invitation
create or replace function public.notify_list_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_title text; v_actor text;
begin
  select title into v_title from lists where id = new.list_id;
  select coalesce(first_name, 'Quelqu’un') into v_actor from profiles where id = new.invited_by;
  insert into notifications (user_id, kind, title, list_id)
  values (new.user_id, 'list_invite', coalesce(v_actor, 'Quelqu’un') || ' t’invite à remplir la liste « ' || coalesce(v_title, '') || ' » avec lui ou elle', new.list_id);
  return new;
exception when others then return new;
end $$;
drop trigger if exists list_editors_notify on public.list_editors;
create trigger list_editors_notify after insert on public.list_editors for each row execute function public.notify_list_invite();

-- l'invitation acceptée prévient la personne qui a invité
create or replace function public.notify_list_invite_accepted() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_title text; v_actor text;
begin
  if old.status = 'pending' and new.status = 'accepted' then
    select title into v_title from lists where id = new.list_id;
    select coalesce(first_name, 'Quelqu’un') into v_actor from profiles where id = new.user_id;
    insert into notifications (user_id, kind, title, list_id)
    values (new.invited_by, 'list_invite_ok', coalesce(v_actor, 'Quelqu’un') || ' a rejoint la liste « ' || coalesce(v_title, '') || ' »', new.list_id);
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists list_editors_accepted on public.list_editors;
create trigger list_editors_accepted after update on public.list_editors for each row execute function public.notify_list_invite_accepted();

-- nouvelle idée : sur une liste partagée, le propriétaire et les co-éditeurs (sauf l'auteur) sont prévenus
create or replace function public.notify_new_item() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_for text; v_title text; v_shared boolean;
begin
  select exists (select 1 from list_editors e where e.list_id = new.list_id and e.status = 'accepted') into v_shared;
  select p.first_name, l.title into v_for, v_title from lists l join profiles p on p.id = coalesce(l.for_user_id, l.owner_id) where l.id = new.list_id;
  insert into notifications (user_id, kind, title, list_id, item_id)
  select u, 'idea',
         case when v_shared then 'Nouvelle idée dans la liste « ' || coalesce(v_title, '') || ' »' else 'Nouvelle idée dans la liste de ' || v_for end,
         new.list_id, new.id
  from (
    select a u from list_audience(new.list_id) a
    union
    select e.user_id from list_editors e where e.list_id = new.list_id and e.status = 'accepted'
    union
    select l.owner_id from lists l where l.id = new.list_id and v_shared
  ) x
  where u <> auth.uid()
    and not exists (select 1 from notifications n where n.user_id = u and n.kind = 'idea' and n.list_id = new.list_id and n.read_at is null);
  return new;
end $$;

-- temps réel
do $$ begin alter publication supabase_realtime add table public.list_editors; exception when others then null; end $$;

-- invitations en attente (la liste n'est pas encore visible tant qu'on n'a pas accepté)
create or replace function public.my_list_invites() returns table (list_id uuid, title text, inviter text)
language sql stable security definer set search_path = public as $$
  select e.list_id, l.title, coalesce(p.first_name, 'Quelqu’un')
  from list_editors e join lists l on l.id = e.list_id left join profiles p on p.id = e.invited_by
  where e.user_id = auth.uid() and e.status = 'pending';
$$;
revoke execute on function public.my_list_invites() from public, anon;
grant execute on function public.my_list_invites() to authenticated;
