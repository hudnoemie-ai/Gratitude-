-- Concerts & événements, version simple : un nouveau type de liste, et un concert est un élément
-- de liste comme un cadeau (lien de la billetterie, ville, fosse ou gradin). Réservations et surprise : celles des cadeaux.
alter table public.lists add column if not exists kind text not null default 'gifts';
do $$ begin
  alter table public.lists add constraint lists_kind_check check (kind in ('gifts', 'concerts'));
exception when duplicate_object then null; end $$;
alter table public.items add column if not exists concert_place text;
do $$ begin
  alter table public.items add constraint items_concert_place_check check (concert_place is null or concert_place in ('fosse', 'gradin'));
exception when duplicate_object then null; end $$;
