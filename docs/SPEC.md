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

(Les rappels par l'Agenda et le Mode replay entrent en V2 : voir §11.)

- Rappels, notifications push, abonnements calendrier (.ics)
- Mode anti-spoiler
- Pro D2 (absente d'ESPN ; pas de source gratuite fiable)
- Joueurs favoris
- Rugby féminin, rugby à 7, autres championnats (URC, Premiership, Super Rugby…)
- Stats des saisons antérieures à 2026-27
- **Vue du dessus** : en recherche, voir §12 et ADR 0005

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

## 11. V2 : le compagnon du week-end

Issu du brainstorming du 12 décembre 2026.

### Vision

> En 3 secondes, savoir quoi regarder, sur quelle chaîne, et ce qui s'est passé.

**Utilisateur de référence** : le père du propriétaire. Il est supporter du **Stade Toulousain** et du **XV de France**, a un iPhone et regarde les Matchs en direct à la télé, parfois en replay. Il est assez à l'aise avec son téléphone et peut être guidé pour un réglage unique.

Pour trier les idées, on se demande : est-ce que ça lui sert le samedi à 14 h ?

**Échéance** : le Tournoi des Six Nations 2027, début février. Exemples, maquettes et tests prennent le Stade Toulousain et le XV de France.

Les contraintes du §3 restent valables : 0 €/mois, pas de comptes, mobile d'abord, en français.

### Lots, dans l'ordre

1. **Fil du match et Feuille de match par numéro** (après-match).
2. **Portraits** (ADR 0007).
3. **Avant-match** et **Mode replay**.
4. **Diffuseurs sans Clé personnelle** et **Abonnement agenda**.

Ensuite, sans ordre fixé : vrai Tableau final avec les scores, classement en direct, partage d'un Match (aperçu WhatsApp), réglage de la taille du texte, alerte quand la collecte est en panne.

Plus tard, s'il faut un petit serveur gratuit (nouvel ADR) : notifications push, pronostics en famille.

### 11.1 Fil du match

- **Collecte** : la collecte enregistre les **Actions** de chaque Match terminé, une liste ordonnée qui contient pour chacune :
  - la minute et la période ;
  - l'équipe et le Joueur ;
  - le type (essai, transformation réussie ou manquée, pénalité, drop, essai de pénalité, carton jaune, carton rouge, entrée, sortie) ;
  - le score après l'Action.

  La chronologie ESPN (`header.competitions[0].details` du « summary ») est rangée dans `data/fil-du-match.json`, un tableau d'Actions par Match (`collector/fil.ts`). Un Fil dont le score ne retombe pas sur le Score final n'est pas enregistré. ESPN ne donne pas les transformations manquées : un essai sans transformation qui le suit est affiché « Non transformé », sans buteur. Les Matchs déjà joués de la saison sont relus une fois pour remplir leur Fil du match (version 3 des feuilles de match).
- **Écran** (page match d'un Match terminé) :
  - défilement vertical sur un axe central : les Actions de l'équipe à domicile à gauche, celles des visiteurs à droite ;
  - repères de minutes et séparateurs « Coup d'envoi », « Mi-temps », « Fin du match ».
- **Tableau de score collé en haut** : il affiche le score et la minute de l'endroit où l'on se trouve dans le Fil.
- **Cartes animées à leur arrivée à l'écran** :
  - essai : avec le Portrait du marqueur, et la transformation dans la même carte ;
  - pénalité et drop : des poteaux ;
  - carton : il se retourne ; pour un jaune, une barre de 10 min « à 14 » ;
  - remplacements : regroupés quand ils ont lieu à la même minute.
- **Courbe d'écart au score** en bas du Fil.
- **Ton** : « ludique mais élégant ». Les animations durent au plus 400 ms et sont désactivées avec le réglage « Réduire les animations ».
- **Si ESPN ne fournit pas de chronologie** pour un Match, l'app n'affiche pas de Fil et garde l'affichage actuel (marqueurs).
- **Maquette de référence** : `maquettes/fil-du-match.html`.

### 11.2 Feuille de match

- **Liste par numéro** (choix d'Alexis du 28 décembre 2026, à la place de la vue terrain prévue au départ) : les 15 titulaires puis les remplaçants, dans l'ordre des numéros, avec Portrait ou Médaillon. Les deux équipes sont côte à côte, ou l'une sous l'autre sur téléphone. Toucher un Joueur ouvre sa fiche.
- **Absents qui ont porté le numéro** : à droite de chaque ligne, en transparent, le Portrait seul (ou le Médaillon) des Joueurs qui ne sont pas sur la Feuille de match mais ont joué d'autres Matchs de la saison avec ce numéro, pour la même équipe. Le plus utilisé d'abord. Toucher un Portrait ouvre la fiche.
- **Avant le Match** : la même liste montre la Feuille de match annoncée, dès qu'ESPN la publie.
- **Plus tard** : pastilles sur chaque Joueur (essais, carton, minute d'entrée ou de sortie).

### 11.3 Portraits

- La collecte lit l'image Wikidata (P18) des Joueurs qui ont une fiche Wikidata, et garde le fichier Commons, l'auteur et la licence.
- L'app affiche une vignette servie par Commons, avec l'attribution sur la Fiche joueur.
- Sans Portrait, l'app affiche un **Médaillon** : couleurs du club (`config/couleurs.json`), numéro de maillot et initiales.
- Seules les licences ouvertes sont gardées (CC BY, CC BY-SA, CC0, domaine public, GFDL) ; NC, ND et usage loyal sont écartés. L'image est revérifiée tous les 30 jours.
- **À mesurer** : la part des Joueurs du Stade Toulousain et du XV de France qui ont un Portrait.

### 11.4 Avant-match

Sur la page d'un Match à venir :

- compte à rebours, Diffuseur, et bouton « Ajouter à mon Agenda » (un seul Match) ;
- **Forme** des deux équipes, en pastilles V/N/D ;
- Feuille de match annoncée (§11.2), dès qu'elle est connue ;
- **joueurs à suivre** : meilleur marqueur d'essais et meilleur buteur de chaque équipe, d'après les Stats de saison ;
- **Enjeu au classement** (il existe déjà, voir §8) ;
- **météo au stade** à l'heure du coup d'envoi (Open-Meteo, gratuit et sans clé), lue par l'appareil dans les 5 jours qui précèdent le Match. Il faut ajouter une table des stades avec leurs coordonnées dans `config/` ;
- **confrontations directes** : seulement les Matchs collectés pour l'instant (depuis 2026-27). Remonter plus loin demande de collecter les saisons passées (à évaluer).

### 11.5 Mode replay

- Un interrupteur dans les Réglages et sur la page match, stocké sur l'appareil.
- Une fois activé, les Scores (final et en direct) sont masqués partout : accueil, calendrier, classements, équipe. Ils sont remplacés par « Terminé · score masqué » ; un appui révèle le score d'un Match.
- Sur la page match, le tableau collé en haut ne dévoile le score qu'au fil du défilement du Fil du match.
- Classements : on prévient seulement (bandeau en mode replay) ; les scores du Tableau final et de la frise des journées sont masqués.
- Un Match révélé (appui sur « Score masqué », ou Fil du match parcouru jusqu'au coup de sifflet) le reste sur l'appareil, jusqu'au prochain changement de mode.

### 11.6 Diffuseurs sans Clé personnelle

Aujourd'hui, sans Clé personnelle, seule la Règle de diffusion s'applique. Or le père n'aura pas de clé. Deux pistes à 0 € sont **à trancher** (la décision fera l'objet d'un ADR qui complète ou remplace l'ADR 0003) :

1. **Lire un programme TV ouvert** (flux XMLTV des chaînes françaises) dans la collecte et y repérer les retransmissions de rugby. Aucune clé n'est nécessaire et le résultat est partagé. Il faut d'abord trouver une source fiable et accessible depuis GitHub Actions.
2. **Mettre la clé Gemini du propriétaire dans un secret GitHub** pour chercher les Diffuseurs une fois pour tous. Cela revient sur la règle « aucun secret côté GitHub » (§4).

### 11.7 Abonnement agenda

- Le build publie un fichier d'agenda par équipe et par Compétition, par exemple `/agenda/stade-toulousain.ics`.
- Chaque Match y figure avec son Diffuseur dans le titre (« Toulouse – Racing · Canal+ ») et un lien vers sa page.
- Sur la page équipe, un bouton « S'abonner dans mon Agenda » s'accompagne d'un mini-guide pour l'iPhone.
- Le téléphone actualise l'abonnement lui-même. Les rappels sont ceux de l'Agenda : pas de serveur, pas de notification de l'app.

### 11.8 À vérifier (petit test dans GitHub Actions, `collector/probe.ts`)

Ce que contient le « summary » ESPN d'un Match du Top 14 :

- la chronologie complète, y compris les transformations manquées et les essais de pénalité ;
- l'arbitre ;
- les stats d'équipe (possession, territoire, plaquages, mêlées, touches) ;
- le meilleur joueur du Match ;
- le moment où la Feuille de match est publiée avant le Match.

Selon les réponses, l'après-match pourra montrer les stats d'équipe et le meilleur joueur.

### 11.9 Jeu de mémoire

Demandé le 21 décembre 2026 : une fois les Portraits là, apprendre à reconnaître les Joueurs de ses équipes favorites.

- **Page** `/memoire/` (et `/ja/memoire/`), liée depuis « Mes matchs » sur l'accueil et depuis la page de chaque équipe qui a au moins 4 Portraits (`?equipe=…` la présélectionne).
- **Joueurs proposés** : l'effectif de la saison (au moins un Match collecté avec l'équipe) qui a un Portrait. Pour une sélection, on ajoute les Joueurs dont le Parcours Wikidata indique la sélection à XV senior comme en cours : un international qui n'a joué aucun Match collecté de sa sélection cette saison (Colombe en décembre 2026) manquerait sinon. Wikidata ne ferme pas toujours ces lignes, donc d'anciens internationaux peuvent apparaître. Les Joueurs avec un simple Médaillon sont laissés de côté : sans visage, rien à retenir. Le build publie `memoire-index.json` ; le filtre sur les favoris se fait sur l'appareil.
- **Deux sens** : « Visage → nom » (une photo, quatre noms) et « Nom → visage » (un nom et son poste, quatre photos). Les trois leurres sont pris dans la même ligne (avants ou arrières) quand c'est possible. Séries de 10 questions.
- **Répétition espacée** (boîtes de Leitner, de 0 à 4) : bonne réponse, boîte suivante ; erreur, retour à 0. Les Joueurs jamais vus et ceux des petites boîtes sortent plus souvent. Un Joueur est **retenu** à partir de la boîte 3 ; la page affiche « n visages retenus sur N ». Les boîtes sont stockées sur l'appareil (`ir:memoire`), effaçables d'un bouton.
- **Revoir l'effectif** : la grille des visages avec nom et poste, avec l'option « Cacher les noms » (un appui révèle un nom).
- **Attribution** : auteur et licence de la photo sous chaque réponse, avec le lien vers Commons.

### 11.10 Passages vidéo des Actions

Demandé le 21 décembre 2026 : revoir chaque essai, pénalité ou carton du Fil du match en vidéo, avec ses différents angles.

- **Source** : le Résumé intégrable du Match (§7). Aucune source gratuite ne publie les caméras une par une ; les **Angles** sont les ralentis que le Résumé enchaîne après l'action.
- **Trouver les secondes** : Gemini, sur l'appareil, avec la Clé personnelle (ADR 0003). On lui passe l'URL YouTube du Résumé (c'est Google qui lit la vidéo : rien n'est téléchargé, et le blocage de YouTube depuis les serveurs ne joue pas) et la liste des Actions retenues (essais, essais de pénalité, pénalités, drops, cartons) avec minute, Joueur, équipe et score. Il rend, en sortie structurée, le Passage en direct puis chaque ralenti, en MM:SS depuis le début de la vidéo. Basse résolution vidéo (`MEDIA_RESOLUTION_LOW`) pour tenir dans le quota gratuit.
- **Garde-fous** : bornes lisibles et dans l'ordre, au plus 75 s par Passage, une seule prise en direct, pas de chevauchement, et des Actions dont l'ordre dans la vidéo suit l'ordre du match (plus longue sous-suite croissante). Ce qui ne passe pas est écarté plutôt que montré faux.
- **Quand** : à l'arrivée du Fil à l'écran, si une Clé est enregistrée et qu'aucune réponse n'est gardée pour ce Résumé. Le résultat est gardé sur l'appareil (`ir:passages:<videoId>`), sans limite de durée : un Résumé ne change pas. Après un échec, pas de nouvel essai automatique pendant 24 h ; un bouton « Réessayer » reste là.
- **Écran** : toucher une carte essai, essai de pénalité, pénalité, drop ou carton ouvre le lecteur YouTube officiel intégré (`start`, `end`, `origin`) **en surimpression, en bas de l'écran, au-dessus du Fil** (qui reste visible), avec un bouton par Angle : « Direct », « Ralenti 1 », « Ralenti 2 »… Une pastille ▶ marque les cartes dont le Passage est retrouvé. Si la recherche n'est pas faite, toucher une carte la lance et le lecteur affiche l'attente ; une action absente du Résumé ouvre le Résumé depuis le début, en le disant ; sans Clé, le lecteur renvoie vers les Réglages. Le nom du Joueur garde son lien. Un bandeau au-dessus du Fil dit où en est la recherche (« 5 actions sur 11 retrouvées dans le résumé »). Fermer coupe la vidéo.
- **Droits** : seulement l'intégration du lecteur officiel. Aucune copie, découpe ni image tirée de la vidéo.
- **Plus tard** : le moteur de vision (dépôt privé, runner) pourra calculer les mêmes Passages en lisant le chrono et le score à l'écran, et les publier pour tous les appareils.

### Critères d'acceptation V2 (lots 1 à 3)

- [ ] Un Match terminé du Stade Toulousain affiche son Fil du match, cohérent avec le Score final, et ses marqueurs.
- [ ] Le tableau collé en haut suit le défilement ; les animations sont désactivées avec « Réduire les animations ».
- [ ] La Feuille de match s'affiche par numéro, avec Portrait ou Médaillon pour chaque Joueur.
- [ ] Un Match à venir affiche la Forme, l'Enjeu au classement et le bouton « Ajouter à mon Agenda ».
- [ ] Avec le Mode replay, aucun score n'apparaît sur l'accueil, le calendrier ni la page du Match tant qu'on ne le demande pas.
- [ ] Tout est prêt et testé sur iPhone avant le premier Match du Tournoi des Six Nations 2027.
## 12. Vue du dessus (en recherche, hors V1, voir ADR 0005)

Issu de la session de grilling du 14 décembre 2026, après la maquette du **Fil du match** (`maquettes/fil-du-match.html`).

### Promesse

- Revoir une action, et à terme tout un Match, sur un terrain vu de haut : les joueurs des deux équipes, le ballon, leurs trajectoires.
- Viser un schéma lisible, et la fidélité (vraies positions des 30 joueurs) au mieux de ce que la vidéo permet.
- Revue tactique après le Match. À moyen terme : des ralentis produits peu après l'action. À long terme, une piste de vente aux systèmes d'arbitrage.
- La fonction pourrait devenir payante. On la mûrit d'abord dans l'app perso, gratuite et sans comptes.

### Source et calcul

- La Vue du dessus se calcule à partir d'une vidéo. Pendant la recherche, on n'utilise que des vidéos gratuites : d'abord les résumés longs officiels (EPCR) ; plus tard un Match complet.
- Les vidéos sont téléchargées pour la recherche privée, supprimées après calcul, jamais redistribuées. Seules les positions calculées sont gardées.
- Le calcul tourne sur Google Colab (carte graphique gratuite), dans un dépôt privé séparé. info-rugby ne fait que lire les résultats.
- La méthode est la vision classique :
  - détecter les joueurs et les suivre d'image en image ;
  - séparer les équipes par la couleur du maillot ;
  - projeter sur le terrain grâce aux lignes visibles (terrain standard de 100 × 70 m, en-buts estimés).
- Gemini (clé personnelle) sert seulement à ce que la vision classique fait mal :
  - repérer les ralentis et gros plans du diffuseur, écartés pendant la recherche ;
  - nommer les phases de jeu ;
  - nommer les lignes du terrain pour l'étalonnage automatique. La vision trouve les lignes au pixel près, Gemini dit laquelle est la médiane ou les 22 m en s'aidant d'autres images de l'extrait (logo du milieu, poteaux), et la géométrie vérifie et corrige un nommage décalé. Les positions restent toujours calculées par la vision.
- Le chrono et le score incrustés par le diffuseur sont lus à l'écran. Ils datent chaque extrait en minute de Match et vérifient la correspondance avec le Fil du match.
- Les positions brutes sont gardées : chaque image, l'horodatage, la confiance de chaque point, à 10 images/s. Le site recevra une version allégée par Match validé (5 images/s, compressée).

### Joueurs hors caméra

- Seuls les joueurs vus ont une position certaine. Les autres ont une **Position estimée**, affichée en grisé : plus le joueur est resté longtemps hors écran, plus le point pâlit (opacité minimale 15 %).
- L'estimation relie la dernière image où le joueur est vu à la suivante. Elle s'appuie sur sa **Fiche de course** (vitesses observées, enrichies match après match ; au départ, la moyenne du poste) et sur les **Trajectoires types** de son poste dans la phase de jeu. On ne voit donc aucun saut quand le joueur réapparaît.
- Un halo montre l'incertitude. Il est au plus grand à mi-chemin entre les deux images où le joueur est vu. Il sera retiré à l'essai s'il surcharge l'écran.
- Sans image suivante (avant la première apparition ou après la dernière), l'incertitude ne fait que croître. Au-delà de 20 s environ, le joueur est placé à la position habituelle de son poste.
- Le ballon est affiché quand il est détecté. Sinon, il est déduit (porteur, ruck, mêlée) et grisé. Une traînée courte rend les passes et les coups de pied lisibles.
- La zone filmée par la caméra est dessinée en léger voile, avec un réglage pour la masquer.

### Noms des joueurs

- Le but est de nommer les 30 joueurs, en combinant :
  - les numéros lus à l'image ;
  - le poste attendu d'après la Feuille de match ;
  - les événements (marqueur, cartons, remplacements aux bonnes minutes) ;
  - la continuité du suivi.
- Un nom ne s'affiche qu'au-dessus de 80 % de confiance. Sinon, on montre le numéro du poste probable. En touchant le point, on voit « probablement Dupont, 72 % ».
- Le lecteur peut faire une **Suggestion de nom**. Tant que l'app est familiale, la suggestion est gardée sur l'appareil et envoyée par un e-mail prérempli. Le vote communautaire viendra avec un serveur, quand l'app sera en ligne pour tous.

### Écran

- Un lecteur plein écran, ouvert depuis le Fil du match. On y trouve :
  - le terrain vu du dessus ;
  - une frise de 0 à 80 min avec les actions, pour sauter de l'une à l'autre ;
  - lecture et pause, vitesses ×1, ralenti et ×¼ ;
  - les noms, qu'on peut toucher.
- « Vue du dessus » sur une carte du Fil du match ouvre ce lecteur directement sur l'action.
- **En place (22 décembre 2026)** : le bouton n'apparaît que sur les cartes dont l'Action figure dans `public/vdd/<espnId>.json.gz` ; un Match sans fichier garde sa page d'avant. Le lecteur s'ouvre en surimpression, comme celui des Passages, et n'est chargé qu'au premier appui. Une rangée de minutes passe d'une Action à l'autre, en attendant la frise de 0 à 80 min. Le score n'y est jamais écrit et, en Mode replay, les Actions suivantes ne sont pas proposées. Avec « Réduire les animations », la lecture ne part pas seule.
- En mode replay, le score n'apparaît qu'au fil de la lecture.
- **L'action en chiffres (24 décembre 2026)** : sous le terrain, jusqu'à quatre mesures d'un essai (départ de l'action, meilleure avancée du ballon, largeur balayée, largeur de la défense), arrondies à 5 m. Une mesure que le moteur ne juge pas assez sûre n'est pas affichée.

### Jalons

1. Un essai du résumé pilote : joueurs vus seulement, couleurs d'équipe, sans noms, terrain calé sur les lignes.
2. Tout le résumé : calage sur le chrono, ralentis et gros plans écartés.
3. Positions estimées : Fiches de course, Trajectoires types, halos.
4. Noms et Suggestions de nom.

Après chaque jalon, la maquette du Fil du match est mise à jour avec le vrai résultat.

### Critère de réussite du pilote

- Match pilote : le premier match de Toulouse en 2026-27 dont le résumé long EPCR est en ligne. À défaut, Exeter – Toulouse 2024-25.
- Au moins 7 essais sur 10 sont compréhensibles en Vue du dessus seule, sans la vidéo.
- Quand les lignes du terrain sont visibles, l'erreur de position reste sous 3 m environ, vérifiée à la main sur quelques images.
