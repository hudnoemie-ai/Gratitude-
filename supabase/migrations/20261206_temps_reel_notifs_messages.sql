-- Temps réel sur les cagnottes + notifications de messages
alter publication supabase_realtime add table public.pots, public.contributions, public.pot_declines, public.pot_partants, public.notifications;

create or replace function public.notify_new_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_list uuid := item_list_id(new.item_id); v_title text;
begin
  select title into v_title from items where id = new.item_id;
  insert into notifications (user_id, kind, title, list_id, item_id)
  select u, 'msg', 'Nouveau message : ' || v_title, v_list, new.item_id
  from list_audience(v_list) u
  where u <> new.user_id
    and not exists (select 1 from notifications n where n.user_id = u and n.kind = 'msg' and n.item_id = new.item_id and n.read_at is null);
  return new;
end $$;
revoke all on function public.notify_new_message() from public, anon, authenticated;
create trigger item_messages_notify after insert on public.item_messages for each row execute function public.notify_new_message();
