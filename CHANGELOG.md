# Gratitude

## À venir
- Piste : couper les notifications d'un groupe précis
- Tester à deux comptes : temps réel, partage, Secret Santa, suppression de compte
- Remplacer les liens Youpili de « Mes envies » par les vrais liens des boutiques
- Ajouter le fichier du schéma de base de données au dépôt
- Traiter les avertissements de sécurité de Supabase
- Piste : choisir par groupe si la section Maison est visible

## 0.114 — 2026-12-25 — Mot de passe oublié : le lien marche
### Correctifs
- Le lien de réinitialisation du mot de passe (et de confirmation d'adresse) n'était plus lu : l'appli le remplaçait par l'accueil à l'ouverture, donc la page « Nouveau mot de passe » ne s'affichait jamais. C'est corrigé.

## 0.113 — 2026-12-19 — Suivi des cadeaux : code et mode flou
### Nouveautés
- Code à 4 chiffres sur la page Suivi des cadeaux, valable sur tous les appareils ; la page se reverrouille quand on la quitte.
- Mode flou : images, titres et prénoms floutés, mémorisé même après fermeture de l'appli ; un tap sur un cadeau le révèle.
- La carte du Budget cache son résumé quand le code ou le flou est actif.
### Technique
- Table suivi_code (sans accès direct) et fonctions suivi_code_status, suivi_code_check (5 essais puis pause de 5 minutes), suivi_code_set, suivi_code_clear.

## 0.112 — 2026-12-19 — 8 nouvelles médailles
### Nouveautés
- 8 médailles : Premier dossier, Bien rangé, Cadeau remis, Tournée de cadeaux, Merci !, À plusieurs mains, Mon petit nom, Secret bien gardé (39 au total, avec les anciennes). « Soirée en vue » est mise de côté : la liste Concerts & événements a été retirée.
- « Mémoire d'éléphant » compte maintenant les cadeaux marqués « Offert » ; « Coups de cœur » parle de cœurs.
### Technique
- `my_badge_stats()` : nouveaux compteurs (folders, given, thanks, coedit, aliases, secrets) ; migration `20261219_medailles_suite.sql`.

## 0.111 — 2026-12-19 — Liste « Concerts & événements » retirée
### Nouveautés
- Le type de liste « Concerts & événements » n'est plus proposé à la création d'une liste (aucune liste de ce type n'existait).

## 0.110 — 2026-12-19 — Liens cassés en premier
### Nouveautés
- Nouvelle option de tri « Liens à remplacer d'abord » dans la liste : les cadeaux dont le lien ne marche plus remontent en tête. Elle n'apparaît que s'il y en a.

## 0.109 — 2026-12-19 — Recherche dans les listes
- Barre de recherche en haut de chaque liste : titre, boutique ou note

## 0.108 — 2026-12-19 — Cadeau retiré : le suivi est gardé
### Nouveautés
- Quand on retire d'une liste un cadeau déjà réservé, il disparaît de la liste mais reste dans le suivi de la personne qui l'avait réservé, avec la mention « Retiré de la liste ».
- L'étape et le numéro de suivi sont conservés.
### Technique
- Colonne removed_at sur les cadeaux ; fonctions remove_item (archive si réservé ou suivi, sinon supprime) et my_removed_reserved.

## 0.107 — 2026-12-19 — Budget allégé
- Bilan de l'année et Historique des cadeaux ne sont plus dans l'onglet Budget & suivi : ils restent dans Profil > Réglages > Bilan et aide

## 0.106 — 2026-12-19 — Suivi : cartes comme dans les listes
- Cadeaux de l'appli : même carte que dans les listes (prix, boutique, titre), en plus petit, avec bandeau d'étape
- Cadeaux ajoutés à la main : pastilles avec l'étape

## 0.105 — 2026-12-19 — Liens Youpili remplacés par ceux des boutiques
### Nouveautés
- Un bandeau propose de remplacer les liens Youpili d'une liste par ceux des boutiques, d'un seul clic ; l'ancien lien est conservé.
- Les cadeaux dont le lien ne marche plus portent l'étiquette « Lien à remplacer ».
### Technique
- Fonction link-fix : suit les redirections Youpili ; remplace automatiquement seulement pour les comptes qui l'ont accepté.

## 0.104 — 2026-12-19 — Cadeaux hors appli dans le suivi
- Bouton « Ajouter un cadeau (hors appli) » : pour qui + nom du cadeau, mêmes étapes, dates et suivi
- Tuiles plus petites (3 par ligne)

## 0.103 — 2026-12-19 — Suivi des cadeaux sur sa propre page
- Le suivi s'ouvre maintenant sur une page dédiée (carte « Suivi des cadeaux » dans Budget & suivi) au lieu d'un tiroir

## 0.102 — 2026-12-19 — Suivi des cadeaux
### Nouveautés
- Onglet « Budget & suivi » : tiroir « Suivi des cadeaux » (privé) avec les cadeaux réservés rangés par personne
- Étapes colorées : Réservé, Payé, En livraison (dates d'arrivée, numéro de suivi), Livré, Emballé

## 0.101 — 2026-12-19 — Soldes en rouge, ruptures en gris
### Correctifs
- Un cadeau en solde a un contour, une étiquette et un prix rouges ; un cadeau en rupture est entièrement grisé.

## 0.100 — 2026-12-19 — Prix à jour, soldes et ruptures
### Nouveautés
- Chaque nuit, le serveur relit les liens des cadeaux : la carte affiche le prix actuel du site, avec « Solde » et l'ancien prix barré quand il baisse.
- Un cadeau en rupture de stock sur le site porte le bandeau « Pas disponible pour le moment ».
### Technique
- Nouvelles colonnes live_price, live_was, live_stock sur les cadeaux, et fonction price-watch lancée chaque nuit.

## 0.99 — 2026-12-19 — Partager : la fiche complète
### Nouveautés
- « Partager » : choix de la liste puis fiche complète préremplie (priorité, dossier, note)
- Après l'ajout, la liste s'affiche en « Tous », triée par « Plus récents »

## 0.98 — 2026-12-19 — Partage : la fiche s'ouvre
### Nouveautés
- Après « Partager vers Gratitude », la fiche du cadeau s'ouvre pour régler priorité, note, prix
- Choix (ou création) d'un dossier à l'ajout, par « Partager » et en ajout manuel

## 0.97 — 2026-12-19 — Partager vers Gratitude
### Nouveautés
- Le choix de liste inclut les listes créées pour un proche et les listes à plusieurs
- La dernière liste utilisée est proposée d'abord

## 0.96 — 2026-12-19 — Tailles : fausse alerte
### Correctifs
- « Gorges du Fier » (ou tout mot « gorge ») ne déclenche plus la taille de soutien-gorge

## 0.95 — 2026-12-19 — Pas de doublon sur les réservations secrètes
### Correctifs
- Sur une liste à plusieurs, on ne peut pas réserver un cadeau déjà réservé par l'autre : « Quelqu'un s'en occupe déjà »

## 0.93 — 2026-12-19 — Bouton Dossiers plus discret
### Correctifs
- Le nombre de dossiers n'est plus dans une pastille colorée, qui faisait penser à une notification : c'est un simple chiffre gris.

## 0.94 — 2026-12-19 — Réservation secrète sur liste à plusieurs
### Nouveautés
- « Je le prends en secret » : réserver sur une liste à plusieurs sans que l'autre le voie ni soit notifié
- « Ajouté par » affiché sur tous les cadeaux d'une liste à plusieurs

## 0.92 — 2026-12-19 — Dossiers sur leur propre page
### Nouveautés
- Les dossiers ont leur propre page : un bouton « Dossiers » en haut de la liste ouvre les tuiles, et chaque dossier s'ouvre sur une page avec ses filtres et sa flèche de retour.
- « Sélectionner » se trouve dans le « … » de chaque cadeau ; une fois lancé, un appui sur les autres cadeaux suffit à les cocher.
### Correctifs
- La pastille de sélection sur les photos disparaît, le contour bleu des cadeaux cochés reste.

## 0.91 — 2026-12-19 — Pastille en haut à droite
### Correctifs
- La pastille de sélection passe en haut à droite de la photo ; les cœurs de priorité reviennent à gauche et l'icône du lien s'écarte pour lui faire de la place.

## 0.90 — 2026-12-19 — Pastille plus discrète
### Correctifs
- La pastille de sélection est plus petite, et le bouton « Sélectionner » écrit sous chaque cadeau disparaît : le contour bleu suffit à voir ce qui est coché.

## 0.89 — 2026-12-19 — Pastille de sélection et icône dossier
### Nouveautés
- Chaque cadeau de sa propre liste a une pastille ronde en haut à gauche de la photo : un appui coche le cadeau et lance la sélection, pour ranger ou déplacer plusieurs cadeaux. Le bouton « Sélectionner » est retiré (l'appui long fonctionne toujours).
- Dans « Tous », une petite icône de dossier signale discrètement les cadeaux qui font déjà partie d'un dossier.

### Correctifs
- La vue « Dossiers » ne montre plus que les dossiers, sans les cadeaux qui n'en font pas partie.

## 0.88 — 2026-12-19 — Filtres dans un dossier
### Correctifs
- Quand on ouvre un dossier, les filtres de priorité et de prix sont de nouveau disponibles ; ils restent masqués seulement dans la vue « Dossiers ».

## 0.87 — 2026-12-19 — Filtres plus clairs avec les dossiers
### Nouveautés
- Dans une liste qui contient des dossiers, « Dossiers » a sa pastille sur une ligne à part, sous « Tous » et les filtres de priorité et de prix.
- Dans la vue « Dossiers » et à l'intérieur d'un dossier, les filtres de priorité et de prix sont masqués : il ne reste que « Tous » et « Dossiers ».

## 0.86 — 2026-12-19 — Cartes de dossier plus petites
### Correctifs
- Sur la tuile d'un dossier, les cartes sont plus petites et ne dépassent plus en bas.

## 0.85 — 2026-12-19 — Déplacer un dossier vers une autre liste
### Nouveautés
- Le menu d'un dossier propose « Déplacer vers une autre liste… » : le dossier est recréé dans la liste choisie avec tous ses cadeaux, et il disparaît de la liste d'origine. Dans « Tous », les cadeaux restent visibles un par un.
- Si un dossier du même nom existe déjà dans la liste de destination, les cadeaux le rejoignent. Un bouton « Annuler » remet tout en place pendant quelques secondes.

## 0.84 — 2026-12-19 — Dossiers sans barre
### Correctifs
- Sur la tuile d'un dossier, la barre foncée devant les cartes est retirée : il ne reste que le fond de couleur et les cartes.

## 0.83 — 2026-12-19 — Dossiers plus simples
### Nouveautés
- Les dossiers s'ouvrent (correction d'un plantage)
- La vue « Dossiers » montre aussi les cadeaux hors dossier
- Le filtre « Dossiers » n'apparaît que s'il existe des dossiers (facultatif)
- Images de dossier sans carte blanche
- La rangée de filtres garde sa position

## 0.82 — 2026-12-19 — Dossiers dans les listes
### Nouveautés
- On peut ranger des cadeaux d'une même liste dans des dossiers (parfums, PC…). Dans les filtres d'une liste, « Tous » montre la liste entière et « Dossiers » montre les dossiers créés ; un appui sur un dossier l'ouvre, avec tri et filtres à l'intérieur.
- Un dossier se crée depuis « Sélectionner », ou par appui long sur un cadeau de sa propre liste, puis « Dossier… ». Il se renomme ou se supprime depuis son menu (les cadeaux restent dans la liste).
- Le dossier s'affiche en classeur : trois cadeaux en éventail sur fond bleu, titre écrit une seule fois sous la tuile ; les autres membres voient « 2/6 pris ».

### Correctifs
- En haut d'une liste, la barre « Idée rapide », le cadenas du groupe et le message « Les réservations te sont cachées » sont retirés (le bouton « Ajouter » fait déjà tout).

## 0.81 — 2026-12-19 — Budget réparti à parts égales
### Nouveautés
- Dans Budget, le budget global est réparti à parts égales (par pas de 5 €) entre les personnes cochées, et se recalcule quand on en coche ou décoche une ou quand on change le total.
- Quand on bouge le curseur d'une personne, sa part est « ajustée » et les autres se partagent le reste. Bouton « Répartir à parts égales » pour tout remettre à plat, et ligne « Réparti : X sur Y ».

## 0.80 — 2026-12-19 — Listes à plusieurs
### Nouveautés
- Une liste peut être remplie à deux (ou plus) : le créateur invite quelqu'un de ses groupes avec le bouton « Partager ».
- La personne invitée accepte ou refuse depuis l'accueil (carte d'invitation + notification), puis ajoute, modifie et supprime des idées avec le créateur.
- « Ajouté par … » sur les idées des autres, notification quand une idée arrive, section « Listes à plusieurs » sur l'accueil, étiquette « à plusieurs » sur les listes partagées.
- Seul le créateur invite, retire quelqu'un, déplace des idées ou supprime la liste ; chacun peut quitter.
### Technique
- Table `list_editors` (invitations, règles de sécurité), colonne `items.added_by`, fonctions `can_edit_list`, `my_list_invites`, migration `20261219_listes_partagees.sql`.
## 0.79 — 2026-12-19 — Dossiers : tu les crées toi-même
### Nouveautés
- Un bouton « + Dossier » apparaît à côté de « Sélectionner » dans la liste pour créer un dossier à la main.

### Correctifs
- La suggestion automatique de dossiers par catégorie est retirée : les dossiers ne se créent plus que par toi.

## 0.78 — 2026-12-19 — Dossiers dans une liste
### Nouveautés
- On peut ranger des cadeaux d'une même liste dans des dossiers (parfums, PC…). Dans la liste, « Sélectionner », on coche, puis « Dossier… » : le dossier apparaît comme une tuile avec les images des premiers cadeaux empilées, son titre et le nombre de cadeaux. Un appui l'ouvre ; le tri et les filtres fonctionnent à l'intérieur.
- Quand une liste contient 4 cadeaux ou plus d'une même catégorie, l'appli propose d'en faire un dossier en un appui (ou « Plus tard »).
- Les autres membres du groupe voient aussi les dossiers, avec le nombre de cadeaux déjà pris. Un dossier se renomme ou se supprime (les cadeaux restent dans la liste) depuis son menu.

## 0.77 — 2026-12-19 — Plus de zoom accidentel, notification plus courte
### Correctifs
- Le zoom (double appui ou pincement) est désactivé : il se déclenchait par accident et déformait l'écran.
- Sur un cadeau réservé par soi, les boutons « Offert » et « Annuler » étaient écrasés dans les tuiles à deux colonnes. Ils s'affichent maintenant côte à côte sous « Réservé par toi », bien lisibles.
- La notification affichée quand on déplace un cadeau dans une autre liste est raccourcie (« Déplacé · Noël 2026 ») et tient sur une seule ligne et ne reste que 3 secondes à l'écran.

## 0.76 — 2026-12-19 — Carte « Pour bien démarrer » plus facile à fermer
### Correctifs
- Le bouton pour fermer la carte « Pour bien démarrer » était trop petit et trop discret. C'est maintenant un carré de 44 pixels bien visible, facile à toucher du pouce.

## 0.75 — 2026-12-18 — L'historique des cadeaux plus facile à trouver
### Correctifs
- L'historique des cadeaux n'était accessible que depuis Réglages, onglet Bilan et aide. Il a maintenant aussi son bouton dans l'onglet Profil et dans la page Budget, à côté du Bilan de l'année.

## 0.74 — 2026-12-18 — Cadeaux offerts : l'historique
### Nouveautés
- Sur un cadeau réservé, un bouton « Offert » le range dans l'historique : il quitte la liste pour tout le monde. On choisit l'événement, la date du cadeau et le prix.
- La personne qui reçoit ne voit le cadeau dans son historique qu'à la date choisie par le donneur, et ne voit jamais qu'il avait été réservé. Un conseil invite à mettre une date un peu plus loin par sécurité.
- Nouvelle page Historique des cadeaux (Réglages) : cadeaux offerts et reçus. Un cadeau rangé par erreur se remet dans la liste.
- Les cadeaux rangés comptent dans le Bilan de l'année.
- « On me l'a offert » : sur sa propre liste, on range un cadeau reçu en disant de la part de qui. La personne est prévenue, voit « déclaré par », et peut confirmer (avec le prix) ou retirer. Tant qu'elle n'a pas confirmé, le cadeau ne compte pas dans son Bilan.
- Après Noël (du 26 décembre au 31 janvier) et après son anniversaire, une carte propose de cocher les cadeaux reçus. Le même écran est disponible dans l'historique.
- « Dire merci » sur un cadeau reçu : un petit mot arrive en notification chez le donneur.

## 0.73 — 2026-12-18 — Concerts et événements
### Nouveautés
- Nouveau type de liste « Concerts & événements », pour soi ou en liste secrète pour quelqu'un.
- Chaque concert a son lien de billetterie, sa ville et un choix fosse ou gradin. Les proches peuvent le prendre comme un cadeau : réservations, cagnottes et surprise sont celles des cadeaux.

## 0.72 — 2026-12-18 — Profil et groupes plus simples
### Nouveautés
- La photo de profil s'enregistre dès qu'on la choisit.
- La carte « Mon profil » passe tout en haut de l'onglet Profil.
- Dans un groupe, « Inviter quelqu'un » et « Événements » sont dans des tiroirs fermés par défaut (ouverts/fermés mémorisés pendant la session).
- Surnom de groupe : chaque membre peut renommer un groupe pour lui seul (crayon dans le groupe). Nouvelle table Supabase `group_aliases` (lecture/écriture limitées à son auteur). Le propriétaire garde « Changer le vrai nom » pour tous.

## 0.71 — 2026-12-18 — Présentation, visite en images et flèche guidée
### Nouveautés
- À l'arrivée dans l'appli, une question remplace les 4 cartes : « Qu'est-ce qui vous amène ? » (noter mes envies, offrir à mes proches, ou les deux), puis de courtes cartes adaptées.
- La visite de l'appli devient un défilé de vraies captures d'écran, de 7 ou 8 écrans selon le choix de départ. La création d'une liste est détaillée en trois écrans : choisir le type, donner un nom et dire pour qui, puis choisir qui la voit. La visite précise qu'une liste est privée par défaut et comment la partager avec un groupe.
- Après la création du compte, un cercle et une courte phrase montrent le prochain geste sur la vraie page d'accueil. Ils visent uniquement vos listes, et le tiroir « Mes listes » s'il est fermé.

### Correctifs
- L'ancienne visite guidée (fausse appli de 20 étapes) est supprimée : elle ne se lance plus à la première connexion.
- Le numéro de version affiché dans Réglages est de nouveau aligné sur le journal des versions.

## 0.70 — 2026-12-18 — Budget : un seul curseur
### Correctifs
- Les bulles de tranches de prix sont retirées : chaque personne a un seul curseur de budget, repéré par la cible 🎯. Les budgets déjà réglés sont conservés.

## 0.69 — 2026-12-18 — Budget : calculs expliqués
### Correctifs
- Sous chaque personne de la sélection, le calcul est détaillé : cadeaux proposés + cadeaux déjà réservés = total, et ce qu'il reste du budget.
- Quand tu écartes un cadeau et qu'aucun autre ne rentre dans le budget, un message reste affiché sur la carte au lieu d'un simple bandeau qui disparaît, et il dit si c'est le budget de la personne ou le budget global qui bloque.

## 0.68 — 2026-12-18 — Budget simplifié
### Nouveautés
- Budget par personne : quatre tranches de prix (0–10 €, 10–50 €, 50–100 €, 100 €+), à choisir ou non. Rien de coché veut dire « pas de limite ». Une flèche « Budget précis » déplie le curseur pour fixer le montant exact.
- Les priorités par personne disparaissent. Si le budget global ne suffit pas, l'appli retire d'abord les cadeaux les plus chers.
- Toucher un cadeau de la sélection ouvre la liste de la personne, avec ce cadeau mis en surbrillance, et un bandeau « Retour à ma sélection » ramène au Budget, sélection conservée (30 minutes).

## 0.67 — 2026-12-18 — Écran de bienvenue qui revenait à chaque ouverture
### Correctifs
- L'écran « Installer l'appli » ne réapparaît plus à chaque ouverture : il s'affiche seulement à la toute première visite, sans compte, dans le navigateur. « Continuer sans installer » est enfin mémorisé.

## 0.66 — 2026-12-18 — Écran d'installation dans l'appli installée
### Correctifs
- L'écran « Installer l'appli » ne s'affiche plus quand on ouvre Gratitude depuis son icône : l'installation est reconnue sous tous ses modes d'affichage et mémorisée une fois vue.

## 0.65 — 2026-12-16 — Animation des médailles
### Nouveautés
- Quand une médaille est gagnée, sur n'importe quel écran, elle apparaît en grand, tourne sur elle-même et des confettis tombent. Plusieurs médailles gagnées d'un coup s'enchaînent. L'animation est réduite si le téléphone demande moins d'animations.

## 0.64 — 2026-12-16 — Aperçu des écrans (appli test)
### Nouveautés
- Dans l'appli test uniquement, un bouton « Aperçu » permet de parcourir les écrans d'un nouvel arrivant sans créer de compte, et de repartir de zéro. Il n'existe pas dans l'appli d'origine.

## 0.63 — 2026-12-16 — Présentation de l'appli
### Nouveautés
- Avant la création du compte, quatre cartes expliquent à quoi sert Gratitude. Elles ne s'affichent qu'une fois, et le lien « Comment ça marche ? » de l'écran de connexion permet de les revoir.

## 0.62 — 2026-12-16 — Logo de l'écran de bienvenue
### Correctifs
- Le logo s'affiche à nouveau sur l'écran « Bienvenue ! » de création du profil (il apparaissait comme un carré vide).

## 0.61 — 2026-12-16 — Notifications dès l'inscription
### Nouveautés
- À la création du compte, une étape propose d'activer les notifications ; sur iPhone elle explique d'abord comment ajouter l'appli à l'écran d'accueil.
- Le guide « Pour bien démarrer » gagne une ligne « Active les notifications », cochée automatiquement une fois activées.

## 0.60 — 2026-12-16 — Fiche perso mise en avant
### Nouveautés
- Après la création du compte, une dernière étape explique à quoi sert la fiche perso et propose de la remplir tout de suite ou plus tard.
- Tant que la fiche est vide, une carte sur l'accueil invite à la remplir ; un seul champ rempli suffit pour qu'elle disparaisse.

## 0.59 — 2026-12-16 — Retrait de la recherche
### Correctifs
- La barre de recherche dans les listes est retirée : elle n'était pas assez claire à l'usage.

## 0.58 — 2026-12-16 — Supprimer avec « Annuler »
### Nouveautés
- Supprimer un cadeau, une liste ou un groupe est immédiat et affiche un bouton « Annuler » pendant quelques secondes, à la place de la fenêtre de confirmation. Les actions qui engagent d’autres personnes gardent leur confirmation.

## 0.57 — 2026-12-16 — Guide pour bien démarrer
### Nouveautés
- Une carte « Pour bien démarrer » en haut de l’accueil propose trois étapes : ajouter un cadeau, rejoindre ou créer un groupe, partager une liste. Elles se cochent toutes seules, la carte disparaît quand tout est fait et peut se fermer avec la croix.

## 0.56 — 2026-12-16 — Notifications vers le bon écran
### Nouveautés
- Toucher une notification du téléphone ouvre le cadeau concerné, la liste, ou l’écran Groupes pour une invitation.

### Correctifs
- Le service worker retrouve sa liste de fichiers à garder en cache, qui avait disparu depuis la 0.50 : l’installation hors ligne et les notifications fonctionnent à nouveau sur les nouveaux appareils.

## 0.55 — 2026-12-16 — Recherche dans les listes
### Nouveautés
- Une barre « Chercher un cadeau » en haut de chaque liste filtre les cadeaux en direct par nom, magasin ou note.
- Les catégories disparaissent : plus de filtre par catégorie, plus d'étiquette sur les cartes, plus de choix dans le formulaire.

## 0.54 — 2026-12-16 — Page de confidentialité
### Nouveautés
- Une page publique de confidentialité explique quelles données sont gardées, y compris pour la connexion avec Google. Elle est accessible depuis Réglages, À propos.

## 0.53 — 2026-12-16 — Connexion avec Google
### Nouveautés
- Un bouton « Continuer avec Google » permet de créer son compte ou de se connecter sans mot de passe.
- Le prénom est repris depuis le compte Google, il reste modifiable.

## 0.52 — 2026-12-16 — Connexion plus claire
### Nouveautés
- L’écran d’accueil a deux onglets, « Créer un compte » et « Me connecter », à la place du petit lien en bas.
- Un lien d’invitation ou un appareil neuf ouvre directement la création de compte.
- Après l’inscription, le message demande de regarder dans les spams et un bouton permet de renvoyer le mail de confirmation.

## 0.51 — 2026-12-16 — Écran de bienvenue
### Nouveautés
- À la première visite dans le navigateur, un écran propose d’installer l’appli avant de créer son compte. On peut aussi continuer sans installer.
- Nouvelle phrase d’accueil : « Pour tes envies et celles de tes proches. »

## 0.50 — 2026-12-16 — Réglages en onglets, listes secrètes dans le profil
### Nouveautés
- Les Réglages sont rangés dans des onglets fermés : Apparence, Bilan et aide, Notifications, Mode simple, Compte, À propos. Chacun s'ouvre au toucher et reste ouvert ou fermé comme tu l'as laissé.
- Le tiroir « Listes secrètes » quitte l'accueil et passe dans l'onglet Profil.

## 0.49 — 2026-12-16 — Fenêtre d'installation
### Correctifs
- La fenêtre « Installe Gratitude » s’affiche au centre de l’écran, un peu vers le haut, au lieu d’en bas.

## 0.48 — 2026-12-16 — Installation facile
### Nouveautés
- Une fenêtre propose d’installer Gratitude quand on l’utilise dans le navigateur (bouton « Installer » sur Chrome, consignes sur iPhone ou depuis Messenger).
- L’installation reste disponible dans les Réglages.

## 0.47 — 2026-12-16 — Le nom de la personne en premier
### Correctifs
- Dans les groupes, chaque liste affiche d'abord le prénom de la personne en gros, puis le titre de la liste et les groupes en dessous.

## 0.46 — 2026-12-16 — Inviter dans un groupe depuis l'appli
### Nouveautés
- Dans un groupe, un bouton permet d'inviter quelqu'un qui a déjà l'appli en tapant son prénom.
- La personne invitée reçoit une notification et accepte ou refuse depuis l'onglet Groupes. Celui qui invite est prévenu quand elle accepte, pas quand elle refuse.
- Un raccourci invite d'un coup tous les membres d'un autre de ses groupes, chacun acceptant de son côté.
- À la création d'un groupe, la fenêtre d'invitation s'ouvre tout de suite, puis celle du partage des listes.
- Les invitations en attente sont visibles dans la page du groupe.

### Correctifs
- Le bandeau de notification ouvre bien le cadeau concerné.

## 0.45 — 2026-12-16 — Priorité sur la photo
### Correctifs
- Le bouton de priorité en bas des cadeaux de sa propre liste disparaît : les cœurs sur la photo suffisent, avec un cœur vide pour en ajouter.

## 0.44 — 2026-12-16 — Partager ses listes en rejoignant un groupe
### Nouveautés
- Quand tu rejoins ou crées un groupe, une fenêtre te laisse cocher tout de suite les listes à partager avec lui.
- Un bouton « Partager mes listes ici » est aussi dans la page du groupe, pour le faire plus tard.

### Correctifs
- Sur l'accueil, la ligne des groupes d'une personne est limitée à deux noms suivis de « +N », au lieu de prendre beaucoup de place.

## 0.43 — 2026-12-16 — Bouton de priorité
### Correctifs
- Le bouton de priorité en bas des cadeaux de sa propre liste n'affiche plus de cœurs : il tient sur une ligne et ne déforme plus la carte. Les cœurs restent sur la photo.

## 0.42 — 2026-12-16 — Budget cadeaux : les cœurs d'abord
### Nouveautés
- La sélection du budget prend d'abord les cadeaux à trois cœurs, puis deux, puis un, tant que ça rentre dans le budget de la personne.
- Une croix en haut à droite de chaque cadeau proposé permet de l'écarter : il est remplacé par le meilleur suivant dans le budget restant.
- Un cadeau écarté n'est plus proposé sur cet appareil, avec un bouton pour tout remettre.

## 0.41 — 2026-12-16 — Cœurs plus discrets et cliquables
### Nouveautés
- Sur ta propre liste, touche les cœurs d’un cadeau pour changer sa priorité directement.
- Les anciennes priorités passent à un cœur.

### Correctifs
- Les cœurs de priorité sont plus petits sur les cadeaux et ne cachent plus la photo.

## 0.40 — 2026-12-16 — Cœurs de priorité
### Nouveautés
- Chaque cadeau peut avoir 1 à 3 cœurs : « J’aime bien », « J’aimerais vraiment » ou « Je ne peux pas vivre sans ».
- Le choix se fait par un petit menu sur le cadeau, ou dans le formulaire d’ajout et de modification.
- Les cœurs sont visibles sur les cadeaux, le tri « Priorités d’abord » suit leur nombre, et une pastille « ♥♥♥ Indispensables » apparaît dans les filtres.
- Les anciennes priorités passent en trois cœurs.

## 0.39 — 2026-12-16 — Les notifications mènent au cadeau
### Nouveautés
- Appuyer sur une notification ouvre la liste, descend jusqu’au cadeau concerné et le met en avant avec une étiquette « Nouveau ».
- Si plusieurs idées ont été ajoutées d’un coup, elles sont toutes mises en avant.

## 0.38 — 2026-12-15 — Mot de passe
### Nouveautés
- Un œil à côté du mot de passe pour l’afficher ou le cacher, à la connexion et à l’inscription.
- Un lien « Mot de passe oublié ? » : on reçoit un lien par e-mail et on choisit un nouveau mot de passe dans l’appli.

## 0.37 — 2026-12-14 — Fin des débordements
### Correctifs
- Les noms très longs (listes, personnes, groupes, événements) passent à la ligne ou sont coupés avec « … » au lieu de déborder de l’écran.
- Testé sur toutes les pages en 320, 360 et 412 px de large.

## 0.36 — 2026-12-14 — Largeur de l’accueil
### Correctifs
- Les listes avec plusieurs groupes ne peuvent plus élargir la page au-delà de l’écran du téléphone.

## 0.35 — 2026-12-14 — Écran du téléphone
### Correctifs
- La page ne peut plus glisser sur le côté ni déborder de l’écran du téléphone.

## 0.34 — 2026-12-14 — Audit et réparation du mode hors ligne
### Correctifs
- Le fichier du mode hors ligne (service worker) avait été vidé par erreur en 0.32 : il est restauré.
- Accès inutiles retirés côté base de données pour les visiteurs non connectés.

## 0.33 — 2026-12-14 — Filtre « Réservés »
### Nouveautés
- Dans la liste de quelqu’un d’autre, une pastille « Réservés » (entre « Tous » et « Priorités ») n’affiche que les cadeaux déjà pris ou en cagnotte.

## 0.32 — 2026-12-14 — Tutoriel et nouveautés des listes secrètes
### Nouveautés
- Les listes secrètes sont expliquées dans la visite guidée et dans « Nouveautés ».

## 0.31 — 2026-12-14 — Listes secrètes
### Nouveautés
- Nouveau tiroir « Listes secrètes » sur l’accueil, fermées par un code à 6 chiffres.
- Le code est vérifié par le serveur : sans lui, personne ne peut lire la liste, pas même les autres membres de l’appli.
- Après 5 codes faux, la liste se bloque 15 minutes.
- Partage par lien, le code se donne à part. Toute personne qui a les deux peut ajouter et cocher des idées.
- La personne qui a créé la liste peut changer le code ou la supprimer.
- Quand tu crées une liste avec le +, tu choisis d’abord : liste normale ou liste secrète.

## 0.30 — 2026-12-13 — Carrés plus raisonnables sur ordinateur
### Correctifs
- Sur grand écran, les carrés des listes épinglées gardent une taille fixe au lieu de grossir avec la fenêtre

## 0.29 — 2026-12-13 — Profil dans le mode simple
### Nouveautés
- Le mode simple a un bouton Mon profil pour renseigner sa taille de haut, de bas, sa pointure et ses couleurs
- Un écran Paramètres permet de passer à l'affichage complet

## 0.28 — 2026-12-13 — Mode simple
### Nouveautés
- Nouveau mode simple pour les personnes peu à l'aise avec le téléphone, à activer dans Réglages sur l'appareil concerné
- Trois gros boutons : mes envies, offrir un cadeau, ce que j'ai prévu
- Écriture très grosse, boutons larges, phrases simples et bouton Retour toujours en haut
- Photo, lien vers le site, prix et précisions de chaque idée affichés en grand pour celui qui offre
- Taille, pointure et couleurs de la personne rappelées pour les vêtements
- Case facultative de précisions et photo facultative pour ajouter une envie
- Un lien en bas de l'accueil permet de repasser à l'affichage complet

## 0.27 — 2026-12-13 — Médailles en tiroir
### Nouveautés
- Sur le profil, seule la dernière médaille obtenue s'affiche en grand
- Toutes les médailles sont rangées dans un tiroir fermé

## 0.26 — 2026-12-13 — Carrés mieux rangés
### Correctifs
- Les grands carrés passent en premier, les petits se rangent à côté, il reste moins de vide

## 0.25 — 2026-12-13 — Carrés plus propres
### Correctifs
- Les listes épinglées n'ont plus que deux tailles de carré, petit sous 20 cadeaux et grand à partir de 20
- Les carrés sont alignés en colonnes, sans trous

## 0.24 — 2026-12-13 — Listes épinglées en carrés
### Nouveautés
- Les listes épinglées s'affichent en carrés dans une mosaïque
- La taille du carré suit le nombre de cadeaux : petit sous 10, moyen de 10 à 29, grand à partir de 30

## 0.23 — 2026-12-13 — Accueil en tiroirs
### Nouveautés
- Sur l'accueil, les prochains événements, mes listes et chez mes proches sont rangés dans des tiroirs
- Les listes épinglées restent toujours visibles
- Chaque tiroir garde l'état dans lequel on l'a laissé, ouvert ou fermé
- Le nombre d'éléments s'affiche sur chaque tiroir fermé

## 0.22 — 2026-12-13 — Version ordinateur
### Nouveautés
- Sur grand écran, le menu passe à gauche et la page utilise toute la largeur
- Événements, listes et cartes de proches s'affichent en colonnes
- Le décor de fond n'apparaît pas sur grand écran
- L'affichage du téléphone ne change pas

## 0.21 — 2026-12-13 — 14 nouvelles médailles
### Nouveautés
- Collection : 300 cadeaux, 1 000 cadeaux, 10 favoris, 5 listes créées
- Offrir : 100 cadeaux réservés, 500 € de cadeaux réservés, première cagnotte proposée
- Organisation : groupe créé, groupe de 8 personnes ou plus, 10 messages sur des cadeaux, événement créé, 5 cadeaux dans l'historique, photo de profil, notifications activées
- Les médailles déjà méritées se débloquent à l'ouverture du profil
- Chaque nouvelle médaille a son dessin

## 0.20 — 2026-12-13 — Retour à l'accueil à l'ouverture
### Nouveautés
- L'appli s'ouvre toujours sur la page d'accueil, listes, quand on la rouvre après l'avoir fermée
- Elle revient aussi à l'accueil après plus de 2 minutes en arrière-plan, sauf si une fenêtre est ouverte
- Un clic sur une notification, un lien d'invitation ou un partage ouvre bien la page prévue

## 0.19 — 2026-12-13 — Médailles et profil en tiroir
### Nouveautés
- 17 médailles à gagner dans le profil, en trois familles : Collection, Offrir et Organisation
- Collection : 10, 20, 50, 100, 200 et 500 cadeaux ajoutés, sans compter les doublons exacts
- Offrir : 1, 10, 25 et 50 cadeaux réservés
- Organisation : premier lot, 10 cadeaux avec un lien, fiche complète, groupe, groupe de 4 personnes ou plus, cagnotte, liste pour un proche sans compte
- Une médaille gagnée n'est jamais perdue, même si les cadeaux sont supprimés
- Une fenêtre prévient quand une médaille est débloquée
- Appuyer sur une médaille montre comment l'obtenir et l'avancement
- Les médailles déjà méritées au premier affichage sont rangées sans fenêtre
- La fiche du profil est rangée dans le tiroir « Mon profil », fermé par défaut

## 0.18 — 2026-12-13 — Test de notification corrigé
### Correctifs
- Le bouton « Envoyer un test » affiche la notification même quand l'appli est ouverte
- Quand le test échoue, le message donne la raison au lieu d'un texte générique

## 0.17 — 2026-12-13 — Notifications sur le téléphone
### Nouveautés
- Notification sur le téléphone, même appli fermée, quand quelqu'un réserve un cadeau dans une liste que l'on voit
- Notification quand une idée est ajoutée à une liste partagée, ou pour une cagnotte ou un message
- La personne pour qui est une liste ne reçoit jamais la notification de réservation
- Réglages → Notifications : activer sur ce téléphone, choisir les types reçus, envoyer un test
- Un clic sur la notification ouvre directement la liste concernée
- Une réservation apparaît aussi dans la cloche et le bandeau de l'appli

## 0.16 — 2026-12-13 — Tailles automatiques
### Correctifs
- Quand le titre d'un cadeau vient d'un lien collé, la taille du profil est maintenant ajoutée dans la note comme pour un titre tapé
- La taille est aussi ajoutée si le profil se charge après la saisie du titre

## 0.15 — 2026-12-13 — Déplacer des cadeaux
### Nouveautés
- Le menu d'un cadeau propose « Déplacer vers… » pour le ranger dans une autre de ses listes
- « Sélectionner » en haut d'une liste permet de déplacer plusieurs cadeaux d'un coup
- Un bouton « Annuler » permet de tout remettre en place juste après un déplacement
- Une confirmation s'affiche quand la liste d'arrivée est visible par plus de monde

## 0.14 — 2026-12-13 — Roue visible pour les liens
### Nouveautés
- Quand on colle un lien, un grand logo tourne à la place de l'image pendant que l'appli cherche l'image, le nom et le prix

## 0.13 — 2026-12-13 — Roue de chargement corrigée
### Correctifs
- Le bouton d'envoi se grise bien pendant le chargement, ce qui évite d'envoyer deux fois

## 0.12 — 2026-12-13 — Roue de chargement
### Nouveautés
- Le logo pivote sur lui-même pendant les chargements : ouverture de l'appli, listes, ajout d'un cadeau, lecture d'un lien, réservation
- Le bouton d'envoi affiche le logo qui tourne et se grise pendant l'action

## 0.11 — 2026-12-09 — Lots de cadeaux
### Nouveautés
- Sur la liste d'un proche, « Composer un lot » permet de cocher plusieurs cadeaux pour un montant
- Une barre en bas affiche le total, le budget et ce qu'il reste, et les cadeaux trop chers pour le reste se grisent
- « Je prends ce lot » réserve tous les cadeaux cochés d'un coup
- Le budget d'un lot est retenu pour chaque liste, ou repris de l'écran Budget

## 0.10 — 2026-12-07 — Proches sans compte
### Nouveautés
- Une liste peut être faite pour un proche sans compte (Papa, un ami) : on écrit son prénom
- Sur ces listes, le bouton « Je le prends » apparaît et les cadeaux pris comptent dans le Budget
- Le code d'invitation du groupe est affiché en grand, avec un bouton pour le copier
- « Chez mes proches » est classé par nombre de cadeaux, les listes les plus remplies en haut
### Correctifs
- Les très longues listes ne ralentissent plus l'appli : les cadeaux s'affichent par paquets avec « Voir plus »

## 0.9 — 2026-12-06 — Saisons et fêtes
### Nouveautés
- Thèmes de saison : hiver, printemps, été, automne, avec des décors derrière les cartes
- Thèmes de fête : Noël, Saint-Valentin, fête des mères, fête des pères, anniversaire
- Réglages pour choisir le thème de saison et le thème de fête
### Correctifs
- Le ruban du logo suit la couleur du thème

## 0.8 — 2026-12-06 — Isara et budget
### Nouveautés
- Page À propos d'Isara et mentions légales
- Appareil photo plus discret, avec un menu « Ajouter »
- Budget : trois propositions de sélection de cadeaux
- Tiroirs Maison et Fondamentaux sur le profil
- Import d'une liste Youpili
### Correctifs
- Le bilan de l'année est accessible depuis Budget et depuis Réglages

## 0.7 — 2026-12-06 — Visite guidée
### Nouveautés
- Visite guidée interactive
- Fenêtre « Quoi de neuf ? »
- Réglages : mode clair ou sombre, bandeau, suppression du compte
- Cartes avec bouton pleine largeur
### Correctifs
- Secret Santa devenu facultatif

## 0.6 — 2026-12-06 — Cagnotte et notifications
### Nouveautés
- Cagnotte sur proposition
- Notifications sans spoiler
- Fil de discussion par cadeau
- Bouton « partant(e) » pour les cagnottes
- Bilan de l'année
- Listes épinglées
- Mise à jour en temps réel
### Correctifs
- Le budget compte les listes créées pour quelqu'un

## 0.5 — 2026-12-06 — Groupes et événements
### Nouveautés
- Cagnotte à plusieurs
- Événements avec compte à rebours
- Secret Santa
- Listes visibles dans plusieurs groupes ou faites pour quelqu'un
- Taille de tuile réglable par liste
### Correctifs
- Compatibilité avec les anciennes listes

## 0.4 — 2026-12-06 — Liens et hors ligne
### Nouveautés
- Classement automatique des cadeaux
- Lecture des liens : titre, image et prix
- Fiche d'un proche accessible depuis sa liste
- Partage vers Gratitude depuis le téléphone
- Détection des doublons
- Mode hors ligne
### Correctifs
- Tiroirs fermés par défaut
- Balayage sans rechargement de la page
- Catégories ajoutées

## 0.3 — 2026-12-05 — Profil et fiche
### Nouveautés
- Idée rapide
- Profil avec suggestions
- Fiche complète : tailles, mesures, morphologie, checklist « avant de payer »
### Correctifs
- Fond bleu-gris
- Saisie directe des tailles

## 0.2 — 2026-12-05 — Style tuiles ruban
### Nouveautés
- Style bleu avec tuiles ruban
- Page liste en grille de deux colonnes
### Correctifs
- Mises à jour immédiates grâce au service worker

## 0.1 — 2026-12-05 — Première version
### Nouveautés
- Listes de cadeaux
- Réservations sans spoiler
- Photo rapide
- Anniversaires à venir
- Budget par liste
### Correctifs
- Chemins relatifs pour GitHub Pages
