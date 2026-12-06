# Gratitude 🙏

PWA de listes de cadeaux en famille : liens avec image automatique, favoris, tri par prix,
plusieurs listes, réservation cachée au propriétaire, groupes (famille, amis…) et 3 niveaux de
visibilité (privée / groupe / personnes choisies). Style sobre, vert sauge.

Aucune étape de build : ce sont de simples fichiers (HTML, CSS, JS) + Supabase pour les comptes.

## Mise en route (≈ 10 minutes)

1. **Supabase** : crée un projet gratuit sur supabase.com.
2. **Base de données** : SQL Editor → New query → colle tout `supabase/schema.sql` → Run.
3. **Connexion** : Project Settings → API → copie *Project URL* et la clé *anon / publishable*,
   puis colle-les dans `config.js` (modifiable directement sur GitHub : crayon → Commit).
4. **E-mails** : Authentication → Sign In / Providers → Email. Pour démarrer sans friction,
   désactive « Confirm email » (tu pourras le réactiver plus tard).
5. **Hébergement** : sur Netlify, *Add new site → Import from Git* → ce dépôt → laisse
   *Build command* vide et *Publish directory* sur `/` → Deploy.
6. **Redirection d'URL** : Supabase → Authentication → URL Configuration → mets l'adresse Netlify
   dans *Site URL*.

## Installer l'appli

- **Android / ordinateur (Chrome, Edge)** : menu → « Installer l'application ».
- **iPhone** : ouvrir le lien dans **Safari** → Partager → « Sur l'écran d'accueil ».

## Notes

- Quand on colle un lien, l'appli lit la page via la fonction Supabase `fetch-meta`
  (`supabase/functions/fetch-meta/`) : titre, image, magasin et prix (données JSON-LD / `og:price`
  quand le site les fournit). Si elle échoue, microlink.io (gratuit, quota limité) prend le relais.
  Si un site bloque les deux, on ajoute une photo, l'adresse de l'image ou le prix à la main.
- Déployer la fonction : `supabase functions deploy fetch-meta` (accès réservé aux comptes connectés).
- La règle de la surprise est appliquée côté base de données (RLS) : le propriétaire d'une liste ne
  peut pas lire les réservations de ses propres cadeaux, même en bidouillant l'appli.
- Le code de `config.js` ne contient que la clé publique (anon) : elle est faite pour être visible.
