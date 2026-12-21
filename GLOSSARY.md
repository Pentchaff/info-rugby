# Info Rugby

Application personnelle (partageable avec des proches) pour suivre le rugby à XV masculin : calendrier des matchs, où les regarder en France, scores, résumés et joueurs.

## Language

### Matchs

**Compétition**:
Un championnat ou un tournoi suivi par l'app : Top 14, Champions Cup, Challenge Cup, Six Nations, Nations Championship, tests internationaux, Rugby Championship, Coupe du monde.
_Avoid_: Ligue, championnat (pour désigner l'ensemble), tournoi (pour désigner l'ensemble)

**Match**:
Une rencontre entre deux équipes dans le cadre d'une Compétition, avec un coup d'envoi à une date et une heure données (heure de Paris).
_Avoid_: Rencontre, partie, game, fixture

**Score final**:
Le résultat d'un Match une fois celui-ci terminé, confirmé par la collecte de données.
_Avoid_: Résultat

**Score en direct**:
Le score d'un Match en cours, avec le temps de jeu, mis à jour pendant que la page est ouverte ; il devient le Score final à la fin du Match.
_Avoid_: Live, score live

**Feuille de match**:
La composition des deux équipes pour un Match (titulaires, remplaçants) et les marqueurs de points.
_Avoid_: Lineup, compo, line-up

**Action**:
Un fait daté d'un Match, à la minute près : essai, transformation (réussie ou manquée), pénalité, drop, essai de pénalité, carton jaune ou rouge, entrée ou sortie d'un Joueur.
_Avoid_: Événement, fait de jeu, play

**Fil du match**:
La suite chronologique des Actions d'un Match, avec le score après chaque point marqué ; on le parcourt du coup d'envoi à la fin du Match.
_Avoid_: Timeline, chronologie, play-by-play, live

**Forme**:
Les résultats (victoire, nul, défaite) des cinq derniers Matchs d'une équipe, toutes Compétitions suivies confondues.
_Avoid_: Dynamique, série

### Classements

**Journée**:
Un tour de la saison régulière d'une Compétition, pendant lequel chaque équipe joue en principe un Match ; numérotée de 1 au nombre total de journées.
_Avoid_: Round, tour, semaine

**Phase finale**:
Les Matchs à élimination directe qui suivent la saison régulière d'une Compétition (barrages, huitièmes, quarts, demi-finales, finale), dont les affiches dépendent des places au classement.
_Avoid_: Playoffs, phases éliminatoires

**Tableau final**:
Le tableau de la Phase finale tel qu'il serait si la saison régulière s'arrêtait aujourd'hui, rempli d'après les places actuelles au classement ; une projection, pas un pronostic.
_Avoid_: Arbre, bracket, tableau de progression

**Classement final**:
Pour le Nations Championship, le classement de 1 à 12, Nord et Sud confondus, une fois la Phase finale jouée : le vainqueur du match entre les n-ièmes de chaque hémisphère prend la place 2n-1, le perdant la place 2n.
_Avoid_: Classement général

**Classement mondial**:
Le classement officiel World Rugby des sélections masculines, publié chaque semaine.
_Avoid_: Ranking, classement IRB

### Où regarder

**Diffuseur**:
La chaîne ou la plateforme qui retransmet un Match en France (ex. Canal+, France 2, beIN Sports).
_Avoid_: Chaîne, broadcaster, canal

**Règle de diffusion**:
Le Diffuseur habituel d'une Compétition, utilisé quand aucun Diffuseur n'a été trouvé pour un Match précis.
_Avoid_: Diffuseur par défaut

**Correction de diffusion**:
Un Diffuseur saisi à la main pour un Match, qui l'emporte sur tout le reste.
_Avoid_: Override

**Clé personnelle**:
La clé Google qu'une personne saisit sur son appareil pour permettre à l'app de chercher les Diffuseurs ; facultative.
_Avoid_: Clé API, token

### Vidéos

**Résumé**:
Une vidéo de temps forts d'un Match terminé, publiée par une chaîne officielle (LNR, EPCR, Six Nations, World Rugby, FFR, diffuseurs).
_Avoid_: Highlights, replay, extrait

**Passage**:
Le moment d'un Résumé qui montre une Action du Fil du match : l'action en direct, puis chacun de ses ralentis (un **Angle** par ralenti). Retrouvé par Gemini sur l'appareil ; le site intègre le lecteur YouTube calé sur ces secondes, sans copier la vidéo.
_Avoid_: Extrait, clip, snippet, séquence

**Mode replay**:
Un réglage de l'appareil qui masque les Scores finaux et les Scores en direct partout dans l'app, pour regarder un Match en différé sans connaître le résultat ; le Fil du match ne dévoile alors le score qu'au fur et à mesure qu'on le parcourt.
_Avoid_: Anti-spoiler, mode sans spoil

**Chaîne officielle**:
Une chaîne YouTube d'une instance ou d'un Diffuseur, seule source autorisée pour les Résumés.
_Avoid_: Source vidéo

**Vue du dessus**:
La reconstitution animée, vue de haut, des positions des joueurs et du ballon pendant un Match, calculée à partir d'une vidéo par le moteur de vision ; en recherche, hors V1 (ADR 0005).
_Avoid_: Minimap, radar, vue 2D, vue tactique

**Position estimée**:
Dans la Vue du dessus, la position d'un joueur que la caméra ne montre pas, déduite de sa Fiche de course et des Trajectoires types entre la dernière image où il est vu et la suivante ; affichée pâlie, d'autant plus que l'absence dure.
_Avoid_: Position fantôme, interpolation

**Fiche de course**:
Les mesures de déplacement d'un Joueur (vitesse de pointe, vitesse de course habituelle, accélération, secondes observées), enrichies match après match ; au départ, les valeurs moyennes de son poste.
_Avoid_: Profil physique, stats de course

**Trajectoire type**:
Un déplacement habituel pour un poste dans une phase de jeu (un ailier qui se replace, un 9 qui rejoint la ruck), appris sur les moments où les joueurs sont vus.
_Avoid_: Pattern, modèle de déplacement

**Suggestion de nom**:
Un nom de Joueur proposé par un lecteur pour un point de la Vue du dessus dont l'identité est incertaine.
_Avoid_: Correction, vote

### Joueurs

**Joueur**:
Un joueur ayant disputé au moins un Match suivi par l'app ; seuls ceux-là ont une fiche.
_Avoid_: Athlète

**Portrait**:
La photo d'un Joueur, sous licence libre ; quand il n'y en a pas, l'app affiche un Médaillon.
_Avoid_: Headshot, photo officielle

**Médaillon**:
La pastille qui remplace le Portrait : couleurs du club, numéro de maillot et initiales du Joueur.
_Avoid_: Avatar

**Jeu de mémoire**:
Le jeu qui fait retenir le visage des Joueurs d'une équipe, en associant Portrait et nom ; un Joueur y est « retenu » après plusieurs bonnes réponses d'affilée.
_Avoid_: Quiz, trombinoscope

**Parcours**:
La succession chronologique des clubs et sélections d'un Joueur, avec les saisons correspondantes.
_Avoid_: Carrière, historique, timeline

**Stats de saison**:
Les chiffres d'un Joueur sur une saison, calculés à partir des Feuilles de match collectées depuis le début de la saison 2026-27.
_Avoid_: Statistiques de carrière

### Personnalisation

**Équipe favorite**:
Une équipe choisie par une personne sur son appareil, dont les Matchs sont mis en avant à l'accueil.
_Avoid_: Abonnement, suivi

**Agenda**:
Le calendrier personnel du téléphone d'une personne (Calendrier d'Apple, Google Agenda), distinct de l'écran Calendrier de l'app.
_Avoid_: Calendrier (pour le téléphone)

**Abonnement agenda**:
Une liste de Matchs (d'une équipe ou d'une Compétition) à laquelle une personne abonne son Agenda, qui se met à jour seule et y fait apparaître chaque Match avec son Diffuseur.
_Avoid_: Fichier .ics, export calendrier
