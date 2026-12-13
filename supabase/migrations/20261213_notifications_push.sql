-- Notifications push (version 0.17)
-- 1. abonnements des téléphones, 2. préférences, 3. config privée (clés), 4. notification de réservation, 5. envoi à chaque nouvelle notification

create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.push_cfg (k text primary key, v text not null);
alter table private.push_cfg enable row level security;
revoke all on private.push_cfg from anon, authenticated;

-- lecture / écriture de la config, réservées à la fonction serveur
create or replace function public.get_push_cfg() returns table (k text, v text)
language sql security definer set search_path = public, private as $$ select k, v from private.push_cfg $$;
create or replace function public.set_push_cfg(p_k text, p_v text) returns void
language sql security definer set search_path = public, private as
$$ insert into private.push_cfg (k, v) values (p_k, p_v) on conflict (k) do update set v = excluded.v $$;
revoke execute on function public.get_push_cfg() from public, anon, authenticated;
revoke execute on function public.set_push_cfg(text, text) from public, anon, authenticated;
grant execute on function public.get_push_cfg() to service_role;
grant execute on function public.set_push_cfg(text, text) to service_role;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy push_sub_select on public.push_subscriptions for select using (user_id = auth.uid());
create policy push_sub_delete on public.push_subscriptions for delete using (user_id = auth.uid());

create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language sql security definer set search_path = public as $$
  insert into push_subscriptions (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth
$$;
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

alter table public.profiles add column if not exists notif_prefs jsonb not null default '{}'::jsonb;

-- Réservation : les autres personnes qui voient la liste sont prévenues (jamais la personne pour qui est la liste)
create or replace function public.notify_new_reservation() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_list uuid; v_for text; v_actor text; v_owner uuid; v_forname text;
begin
  select i.list_id into v_list from items i where i.id = new.item_id;
  if v_list is null then return new; end if;
  select l.owner_id, l.for_name, coalesce(l.for_name, p.first_name) into v_owner, v_forname, v_for
    from lists l left join profiles p on p.id = coalesce(l.for_user_id, l.owner_id) where l.id = v_list;
  select coalesce(first_name, 'Quelqu’un') into v_actor from profiles where id = new.user_id;
  insert into notifications (user_id, kind, title, list_id, item_id)
  select u, 'res', coalesce(v_actor, 'Quelqu’un') || ' a réservé un cadeau pour ' || coalesce(v_for, 'un proche'), v_list, new.item_id
  from (select a u from list_audience(v_list) a
        union select v_owner where v_forname is not null) x
  where u <> new.user_id
    and not exists (select 1 from notifications n where n.user_id = u and n.kind = 'res' and n.list_id = v_list and n.created_at > now() - interval '2 minutes');
  return new;
exception when others then return new;
end $$;
drop trigger if exists reservations_notify on public.reservations;
create trigger reservations_notify after insert on public.reservations for each row execute function public.notify_new_reservation();

-- Chaque nouvelle notification part aussi en push
create or replace function public.push_on_notification() returns trigger
language plpgsql security definer set search_path = public, extensions, private as $$
declare v_url text; v_secret text;
begin
  if new.kind = 'pot_reminder' then return new; end if;
  select v into v_url from private.push_cfg where k = 'fn_url';
  select v into v_secret from private.push_cfg where k = 'secret';
  if v_url is null or v_secret is null then return new; end if;
  perform net.http_post(url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := jsonb_build_object('user_id', new.user_id, 'kind', new.kind, 'title', new.title, 'list_id', new.list_id));
  return new;
exception when others then return new;
end $$;
drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications for each row execute function public.push_on_notification();
