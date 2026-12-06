# Info Rugby : cahier des charges V1

Issu de la session de grilling du 5 novembre 2026. Le vocabulaire (mots en **gras** ci-dessous) est défini dans [`GLOSSARY.md`](../GLOSSARY.md). Les décisions structurantes sont dans [`docs/adr/`](./adr/).

## 1. Objectif et public

- Application web personnelle pour suivre le rugby : horaires, où regarder, scores, résumés, joueurs.
- Utilisateur principal : le propriétaire. Partage possible par lien avec des proches (amis, famille).
- **Pas de comptes ni d'authentification.** Les préférences sont stockées sur chaque appareil (localStorage).
- Usage visé : ouverte souvent depuis l'écran d'accueil du téléphone (« c'est à quelle heure, sur quelle chaîne, quel score ? »).

## 2. Périmètre

### Compétitions suivies (rugby à XV masculin)

- Top 14 (la Pro D2 est retirée de la V1 : voir ADR 0002)
- Champions Cup, Challenge Cup
- Six Nations, Nations Championship (tests de juillet et novembre depuis 2026), autres tests internationaux, Rugby Championship, Coupe du monde

### Exclu de la V1

- Rappels, notifications push, abonnements calendrier (.ics)
- Mode anti-spoiler
- Pro D2 (absente d'ESPN ; pas de source gratuite fiable)
- Joueurs favoris
- Rugby féminin, rugby à 7, autres championnats (URC, Premiership, Super Rugby…)
- Stats des saisons antérieures à 2026-27

## 3. Contraintes générales

- Interface en **français**. Toutes les heures sont affichées en **heure de Paris** (Europe/Paris).
- **Mobile d'abord**, installable comme PWA (manifest et icône), mais sans mode hors ligne exigé.
- Thème clair et sombre selon le réglage du système.
- Coût **0 €/mois**, sans exception.
- Le nom affiché est « Info Rugby ».

## 4. Architecture (voir ADR 0001)

- **Hébergement** : GitHub Pages, site 100 % statique. Le dépôt doit être public (compte GitHub gratuit).
- **Stack** : Astro et TypeScript. Toutes les pages sont pré-générées en HTML. Le JavaScript côté client est limité aux **Équipes favorites**, à la recherche et aux filtres.
- **Collecte** : un workflow GitHub Actions planifié :
  1. il appelle les sources externes ;
  2. il écrit des fichiers de données JSON versionnés dans le dépôt ;
  3. il rebuild le site et le déploie sur Pages.
- **Aucun secret côté GitHub** : la collecte n'utilise aucune clé. La recherche des Diffuseurs se fait depuis l'appareil avec la **Clé personnelle** de chaque personne (ADR 0003).
- **Fréquence de collecte** :
  - toutes les 15 min pendant les créneaux de match (du coup d'envoi jusqu'à environ 2 h 30 après) ;
  - quelques fois par jour en dehors de ces créneaux.

  Utiliser une minute « impaire » dans le cron, car GitHub Actions retarde les tâches de 5 à 30 min.
- **Objectif de fraîcheur** : le **Score final** est visible environ 30 min après la fin du **Match**.
- **Activité du dépôt** : les commits de données du bot empêchent GitHub de désactiver les workflows planifiés (désactivation après 60 jours sans activité).
- **Affichage** : chaque page indique « mis à jour il y a X min ».

## 5. Sources de données

| Donnée | Source | Notes |
| --- | --- | --- |
| Matchs, horaires, Scores finaux, Feuilles de match, Classements, effectifs, logos | API non officielle ESPN (`site.api.espn.com/apis/site/v2/sports/rugby/{leagueId}/…`), sans clé (ADR 0002) | Accès derrière un **adaptateur** interchangeable. Pas de repli payant (0 €). |
| Diffuseur d'un Match | Gemini avec Google Search grounding, appelé depuis le navigateur avec la Clé personnelle | Voir §6 |
| Résumés | Flux RSS YouTube des **Chaînes officielles** et oEmbed YouTube | Voir §7. Sans clé, l'API YouTube Data n'est pas utilisée. |
| Classement mondial des sélections | API publique World Rugby (`api.wr-rrc.worldrugby.org/rugby/v1/rankings/mru`), sans clé | Lue à chaque collecte complète ; l'ancien fichier est gardé en cas d'échec |
| Parcours d'un Joueur | Wikidata (clubs et sélections avec dates de début et de fin) | Sans clé |

### À vérifier en tout premier (spike)

1. Les identifiants ESPN de chaque Compétition et la couverture de la Pro D2. Résultat : la Pro D2 est absente d'ESPN ; elle est retirée de la V1.
2. Le contenu des endpoints ESPN « summary » pour le rugby : Feuille de match, marqueurs, stats joueurs avancées (plaquages, mètres, franchissements, turnovers).
3. Les identifiants des chaînes YouTube officielles et le comportement d'oEmbed sur une vidéo non intégrable.
4. La couverture de Wikidata sur un échantillon de joueurs du Top 14.

## 6. Où regarder

Ordre de résolution du **Diffuseur** d'un Match, du plus prioritaire au moins prioritaire :

1. **Correction de diffusion** : un fichier du dépôt (ex. `data/corrections-diffusion.json`), modifiable à la main depuis l'app GitHub. Elle l'emporte toujours.
2. **Gemini**, seulement si une Clé personnelle est enregistrée sur l'appareil. À l'ouverture de l'accueil, l'app demande à Gemini le ou les Diffuseurs en France pour les Matchs des 7 prochains jours :
   - les Matchs qui ont une Correction de diffusion ou une réponse de moins de 24 h en cache local sont sautés ;
   - sortie structurée avec les URL sources ;
   - la réponse est validée contre une liste connue de Diffuseurs (Canal+, France 2, France 3, France TV, TF1, L'Équipe TV, beIN Sports, Rugby+…) ;
   - la réponse est gardée en cache sur l'appareil (localStorage), sans partage entre appareils.
3. **Règle de diffusion** : le Diffuseur habituel de la Compétition, défini dans un fichier de configuration du dépôt.

L'app affiche le Diffuseur et sa provenance (corrigé, trouvé avec sources, ou habituel). Elle respecte les obligations d'affichage liées au grounding Google (liens sources).

## 7. Résumés

- Après chaque Match terminé, la tâche lit les flux RSS (15 dernières vidéos) des Chaînes officielles concernées : EPCR, Canal+ Sport, Six Nations Rugby, World Rugby, FFR.
- Elle retient la vidéo dont le titre contient les deux équipes (avec une correspondance tolérante sur les noms), publiée après le coup d'envoi.
- Elle vérifie via oEmbed si la vidéo est intégrable :
  - si oui, le lecteur YouTube est intégré dans la Page match. Le compte YouTube connecté dans le navigateur s'applique naturellement (historique, Premium), sans connexion côté app ;
  - sinon, l'app affiche un lien vers YouTube.
- S'il n'y a aucun Résumé (cas fréquent pour le Top 14, dont les droits sont chez Canal+), l'app affiche un bouton « Voir sur Canal+ » ou vers le Diffuseur.
- La recherche s'arrête quelques jours après le Match si rien n'est trouvé.

## 8. Écrans

### Accueil

- « Mes matchs » en tête (prochains Matchs et derniers Scores finaux des Équipes favorites), si des favoris sont définis.
- Deux onglets en haut : « À venir » (prochains Matchs : date, heure, Compétition, Diffuseur) et « Résultats » (Scores finaux des 8 derniers jours, groupés par jour, avec leur nombre). Lien direct : `#resultats`.

### Calendrier

- Toute la saison en cours.
- Filtres par Compétition et par équipe.
- Regroupé par journée ou par date.

### Page match

- Équipes et logos, date et heure, lieu si disponible, Diffuseur avec provenance.
- Score final.
- Feuille de match (titulaires et remplaçants) et marqueurs. Chaque nom de Joueur mène à sa fiche.
- Résumé (vidéo intégrée, lien, ou bouton vers le Diffuseur).

### Page équipe

- Logo, Compétitions, prochains Matchs et derniers résultats.
- Effectif (Joueurs ayant une fiche).
- Bouton ajouter ou retirer des Équipes favorites.

### Fiche joueur

- Nom, poste, club actuel, sélection, âge, photo si disponible.
- **Parcours** : frise chronologique par club et par sélection, avec les saisons. Si Wikidata ne connaît pas le Joueur, la frise montre seulement le club actuel (« depuis la saison X » si connu), sans message d'erreur.
- **En bref** : les 2 points forts les plus marquants du joueur par rapport à son poste.
- **Ratios et comparaison** (`src/lib/playerStats.ts`) : minutes par match, essais par 80 min, points par match, points au pied par match (buteurs), part des essais de l'équipe, taux de titularisation, victoires quand il joue, cartons par 80 min. Chaque ratio est comparé à la moyenne des joueurs du même poste ayant joué au moins 3 matchs (« +52 % vs la moyenne des ailiers »), avec son rang et une échelle.
- Le temps de jeu est reconstitué à partir des remplacements et cartons rouges de la chronologie ESPN.
- **Stats de saison** :
  - de base, toujours présentes : matchs joués, titularisations, essais, points ;
  - avancées, affichées seulement si la source les fournit : plaquages, mètres parcourus, franchissements, turnovers.
- Liste de ses Matchs de la saison : titulaire ou remplaçant, essais.

### Réglages

- Saisir, tester et supprimer la Clé personnelle (stockée uniquement sur l'appareil).
- Mini-guide « Comment obtenir une clé gratuite » :
  - création de la clé dans Google AI Studio ;
  - recommandation de la restreindre au domaine `pentchaff.github.io` et à l'API Gemini (Generative Language API).
- Sans clé, l'app reste complète. Seuls les Diffuseurs sont moins précis (Règle de diffusion).

### Score en direct (voir ADR 0004)

- Sur les cartes de match (accueil, calendrier, frise des journées) et la page du match : score, temps de jeu (« 52' », « Mi-temps ») et badge « En cours ».
- Le navigateur interroge ESPN toutes les 30 s, seulement si un Match est en cours ou commence dans le quart d'heure, et seulement quand la page est à l'écran.
- À la fin du Match, le score passe en « Terminé » ; la collecte suivante le confirme comme Score final.
- Si ESPN ne répond pas : dernier score gardé, mention discrète « Direct indisponible ».
- Plus tard : classement en direct. Exclu : notifications, Feuille de match en direct.

### Classements

- Un classement par Compétition (avec les poules quand il y en a), zones colorées (qualification, accession, relégation). Nations Championship : deux classements, hémisphère Nord et hémisphère Sud.
- Avancement au-dessus du classement : « Journée 4 sur 6 · en cours » (total = matchs joués + matchs encore au calendrier), frise animée des Journées (jouées, en cours, à venir, puis Phases finales menant au Tableau final). Toucher une Journée affiche ses matchs prévus au calendrier (logos, jour, heure ou « à fixer », score si joué) ; par défaut la Journée en cours ou la prochaine (`src/lib/journees.ts`).
- Tableau final sous le classement (Top 14, Champions Cup, Nations Championship) : la Phase finale si la saison régulière s'arrêtait aujourd'hui, avec les logos, animé à son arrivée à l'écran ; l'Équipe favorite et son chemin sont mis en valeur. Affiché dès que chaque équipe a joué. Projection seulement : le vrai tableau avec les scores viendra plus tard (`src/lib/finals.ts`).
- « Comment marche ce classement ? » : barème des points, bonus offensif et défensif, ce que donne chaque place, règles d'égalité (`src/lib/rules.ts`).
- « Et si… ? » : simulateur de la prochaine journée. On choisit le résultat de chaque match, le classement projeté se recalcule (variations de places).

### Enjeu au classement (page match)

- Pour un Match à venir dont les deux équipes sont dans le même classement (ou chacune dans son hémisphère pour la Nations Championship) : place des deux équipes selon chaque résultat possible (victoire avec ou sans bonus, bonus défensif, nul), les autres matchs restant non joués.
- Départage simplifié : points, puis différence de points actuelle (indiqué à l'écran).

### Recherche

- Recherche de Joueurs par nom, et d'équipes.

## 9. Règles métier

- Un **Joueur** n'a une fiche que s'il figure sur au moins une Feuille de match d'un Match suivi.
- Les Stats de saison sont calculées par l'app à partir des Feuilles de match collectées.
- Au premier lancement, la tâche rattrape tous les Matchs déjà joués de la saison 2026-27. Les stats s'accumulent ensuite saison après saison. Les saisons antérieures n'ont pas de stats, seulement le Parcours.
- Une **Équipe favorite** est stockée sur l'appareil, sans synchronisation entre appareils.

## 10. Critères d'acceptation V1

- [ ] Le site est publié sur GitHub Pages, installable sur l'écran d'accueil d'un iPhone et d'un Android.
- [ ] Toutes les Compétitions du §2 apparaissent au Calendrier, avec les horaires en heure de Paris.
- [ ] Chaque Match à venir affiche un Diffuseur et sa provenance, avec ou sans Clé personnelle. Une Correction de diffusion poussée dans le dépôt apparaît au déploiement suivant.
- [ ] Un Score final apparaît dans l'heure qui suit la fin d'un Match.
- [ ] Les Résumés EPCR s'affichent en vidéo intégrée. Un Match sans Résumé intégrable affiche un lien ou le bouton du Diffuseur.
- [ ] Une Fiche joueur affiche le Parcours (quand Wikidata l'a) et les Stats de saison de base depuis le début de la saison 2026-27.
- [ ] Les Classements de chaque Compétition sont affichés.
- [ ] Les Équipes favorites persistent sur l'appareil et alimentent « Mes matchs ».
- [ ] Aucune clé API n'apparaît dans le dépôt ni dans le site publié. La Clé personnelle ne quitte l'appareil que vers l'API Gemini.
