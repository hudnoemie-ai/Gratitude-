-- Historique privé des cadeaux déjà offerts (visible seulement par celui qui offre)
create table public.gift_history (
  id uuid primary key default gen_random_uuid(),
  giver_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  year int not null default extract(year from now())::int,
  note text,
  created_at timestamptz not null default now()
);
create index gift_history_giver_recipient_idx on public.gift_history (giver_id, recipient_id);
alter table public.gift_history enable row level security;
create policy gh_select on public.gift_history for select to authenticated using (giver_id = (select auth.uid()));
create policy gh_insert on public.gift_history for insert to authenticated with check (giver_id = (select auth.uid()));
create policy gh_delete on public.gift_history for delete to authenticated using (giver_id = (select auth.uid()));
