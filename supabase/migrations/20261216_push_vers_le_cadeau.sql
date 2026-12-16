-- Les notifications push transmettent aussi le cadeau concerné (item_id),
-- pour ouvrir directement le bon cadeau en touchant la notification.
create or replace function public.push_on_notification()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'extensions', 'private'
as $function$
declare v_url text; v_secret text;
begin
  if new.kind = 'pot_reminder' then return new; end if;
  select v into v_url from private.push_cfg where k = 'fn_url';
  select v into v_secret from private.push_cfg where k = 'secret';
  if v_url is null or v_secret is null then return new; end if;
  perform net.http_post(url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := jsonb_build_object('user_id', new.user_id, 'kind', new.kind, 'title', new.title, 'list_id', new.list_id, 'item_id', new.item_id));
  return new;
exception when others then return new;
end $function$;
