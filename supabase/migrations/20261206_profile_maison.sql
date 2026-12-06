-- Fiche : tiroir « Maison » (literie, coussins…) et « fondamentaux » (téléphone, couleurs, marques).
-- Même table, donc même confidentialité que le reste de la fiche (visible seulement par les groupes choisis).
alter table public.profile_details add column if not exists home jsonb;
alter table public.profile_details add column if not exists extra jsonb;
