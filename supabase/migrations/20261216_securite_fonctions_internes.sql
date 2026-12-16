-- Fonctions internes : plus appelables depuis l'API par les utilisateurs connectés.
-- Les déclencheurs (triggers) continuent de fonctionner : leur droit d'exécution n'est pas vérifié au déclenchement.
revoke execute on function public.get_push_cfg() from public, anon, authenticated;
revoke execute on function public.set_push_cfg(text, text) from public, anon, authenticated;
grant execute on function public.get_push_cfg() to service_role;
grant execute on function public.set_push_cfg(text, text) to service_role;
revoke execute on function public.notify_new_item() from public, anon, authenticated;
revoke execute on function public.notify_new_message() from public, anon, authenticated;
revoke execute on function public.notify_new_reservation() from public, anon, authenticated;
revoke execute on function public.push_on_notification() from public, anon, authenticated;
