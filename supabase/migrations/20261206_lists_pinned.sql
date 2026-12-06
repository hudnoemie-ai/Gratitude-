-- Listes épinglées (grandes tuiles sur l'accueil)
alter table public.lists add column pinned boolean not null default false;
