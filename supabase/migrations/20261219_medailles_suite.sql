-- Médailles, suite : nouveaux compteurs (dossiers, cadeaux offerts, merci, listes à plusieurs, surnoms, listes secrètes)
-- et « history » qui compte maintenant aussi l'historique « Offert » (table gifts).
create or replace function public.my_badge_stats()
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select jsonb_build_object(
    'items', (select count(*) from (select distinct lower(i.title), coalesce(i.url, '') from items i join lists l on l.id = i.list_id where l.owner_id = auth.uid()) x),
    'links', (select count(*) from (select distinct lower(i.title), i.url from items i join lists l on l.id = i.list_id where l.owner_id = auth.uid() and coalesce(i.url, '') <> '') x),
    'res', (select count(*) from reservations where user_id = auth.uid()),
    'lot', (select count(*) from (select 1 from reservations where user_id = auth.uid() group by created_at having count(*) >= 2) x),
    'fiche', (select count(*) from profile_details d where d.user_id = auth.uid()
        and nullif(trim(coalesce(d.tastes, '')), '') is not null
        and (coalesce(d.shoe_size, '') <> '' or exists (select 1 from jsonb_each_text(coalesce(d.sizes, '{}'::jsonb)) s where s.value <> '' and s.key not like 'cm\_%' and s.key not in ('cut', 'show_advice')))
        and exists (select 1 from jsonb_each_text(coalesce(d.home, '{}'::jsonb)) h where h.value <> '')),
    'groups', (select count(*) from group_members where user_id = auth.uid()),
    'tribu', (select count(*) from group_members gm where gm.user_id = auth.uid() and (select count(*) from group_members g2 where g2.group_id = gm.group_id) >= 4),
    'pot', (select count(*) from contributions where user_id = auth.uid()),
    'proche', (select count(*) from lists where owner_id = auth.uid() and for_name is not null),
    'favs', (select count(*) from items i join lists l on l.id = i.list_id where l.owner_id = auth.uid() and i.favorite),
    'lists', (select count(*) from lists where owner_id = auth.uid()),
    'eur', (select coalesce(round(sum(i.price)::numeric), 0) from reservations r join items i on i.id = r.item_id where r.user_id = auth.uid()),
    'potstart', (select count(*) from pots where by_user = auth.uid()),
    'owned', (select count(*) from groups where owner_id = auth.uid()),
    'grande', (select count(*) from group_members gm where gm.user_id = auth.uid() and (select count(*) from group_members g2 where g2.group_id = gm.group_id) >= 8),
    'msgs', (select count(*) from item_messages where user_id = auth.uid()),
    'events', (select count(*) from events where created_by = auth.uid()),
    'history', (select count(*) from gift_history where giver_id = auth.uid()) + (select count(*) from gifts where giver_id = auth.uid() and confirmed),
    'avatar', (select count(*) from profiles where id = auth.uid() and coalesce(avatar_url, '') <> ''),
    'push', (select count(*) from push_subscriptions where user_id = auth.uid()),
    'folders', (select count(*) from folders f join lists l on l.id = f.list_id where l.owner_id = auth.uid()),
    'given', (select count(*) from gifts where giver_id = auth.uid() and confirmed),
    'thanks', (select count(*) from gifts where recipient_id = auth.uid() and thanks_at is not null),
    'coedit', (select count(*) from list_editors where status = 'accepted' and (user_id = auth.uid() or invited_by = auth.uid())),
    'aliases', (select count(*) from group_aliases where user_id = auth.uid()),
    'secrets', (select count(*) from secret_lists where owner_id = auth.uid())
  )
$function$;
