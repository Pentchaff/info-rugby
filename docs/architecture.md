# Architecture : Info Rugby et son moteur de vision

**Statut : validée le 15 décembre 2026** pour le choix du runner (ADR 0006). Elle sert le MVP v1 décrit dans [`intent.md`](../intent.md). Les autres choix (format v2, stockage) deviendront des ADR à leur mise en œuvre.

## 1. Vue d'ensemble

```
                     ┌────────────────────────── info-rugby (public) ───────────────────────────┐
 ESPN, Wikidata,     │ collector/ (GitHub Actions, 15 min)                                      │
 RSS YouTube  ──────▶│   matchs, Fil du match, résumés  ──▶ data/*.json                          │
                     │   NOUVEAU : data/videos.json (résumés longs à analyser, état publié)       │
                     │ src/ (Astro) ──▶ GitHub Pages : page match, « Revoir » ──▶ lecteur          │
                     │ public/vdd/<espnId>.json.gz  ◀── positions allégées + analyses            │
                     └──────────────▲─────────────────────────────────────┬─────────────────────┘
                                    │ PR/commit du bot (positions)         │ lu par la file
                     ┌──────────────┴──── info-rugby-vision (privé) ───────▼─────────────────────┐
                     │ vdd/ : moteur (détection, suivi, équipes, étalonnage, phases, stats)       │
                     │ orchestrateur/ : file de travaux, états, purge des vidéos                   │
                     │ .github/workflows/moteur.yml  ──▶ runner auto-hébergé (ordinateur d'Alexis)│
                     └──────────────┬────────────────────────────────────────────────────────────┘
                                    │ positions brutes (10 i/s)
                                    ▼
                         Google Drive « vue-du-dessus/ » (ou Releases privées)
```

Deux dépôts, comme aujourd'hui, avec une frontière nette :

| | info-rugby (public) | info-rugby-vision (privé) |
| --- | --- | --- |
| Rôle | Produit : collecte des données de match, site, lecteur | Actif : moteur de vision, orchestration, positions brutes |
| Langage | TypeScript, Astro | Python |
| Exécution | GitHub Actions (cloud), GitHub Pages | Runner auto-hébergé + carte graphique gratuite (voir §3) |
| Secrets | aucun (ADR 0001) | jeton GitHub limité, clé Gemini, accès Drive |
| Contrat entre les deux | `data/videos.json` (entrée) et `vdd-positions` v2 allégé (sortie) | |

## 2. Le contrat entre les deux dépôts

### Entrée : `data/videos.json` (écrit par la collecte d'info-rugby)

La collecte lit déjà les flux RSS des Chaînes officielles. Elle y ajoute les Résumés des Matchs terminés (`collector/videos.ts`), sauf les directs et les matchs entiers. Les flux RSS ne donnent pas la durée : c'est le moteur qui écarte, avant de télécharger, ce qui ne dure pas de 6 à 30 min.

```json
{ "videos": [ { "espnId": "604256", "competition": "champions-cup", "videoId": "abc123",
                "url": "https://www.youtube.com/watch?v=abc123", "title": "…", "publishedAt": "…",
                "home": { "name": "Toulouse", "colors": ["#c8102e", "#111111"] }, "away": { "name": "…", "colors": null } } ] }
```

Public et sans secret : ce ne sont que des liens vers des vidéos publiques.

### Sortie : `vdd-positions` (écrit par le moteur)

- **Brut**, version 1 actuelle, 10 images/s : gardé côté privé, jamais publié.
- **Allégé**, version 2 (ADR 0008) : 5 images/s, décimètres entiers, rangé **par Action** du Fil du match. Publié dans `info-rugby/public/vdd/<espnId>.json.gz`, quelques dizaines de Ko par match. Chaque essai peut y porter ses mesures (`stats`) ; `phases` s'y ajoutera quand le moteur les calculera.

Le schéma est décrit une seule fois, en JSON Schema, dans `info-rugby-vision/schemas/`, et copié dans info-rugby pour les tests.

## 3. Le moteur autonome (acquisition, calcul, suppression)

### La contrainte qui décide de tout

YouTube bloque `yt-dlp` depuis les adresses de centres de données (« Sign in to confirm you're not a bot ») : Colab, Kaggle et GitHub Actions sont touchés. Le carnet actuel le prévoit déjà (« si YouTube bloque », dépôt manuel dans Drive). **Le téléchargement doit donc partir d'une connexion domestique.**

### Décision : un runner GitHub auto-hébergé sur l'ordinateur d'Alexis (ADR 0006)

- Gratuit, piloté par un workflow planifié du dépôt privé (journal, relance, notifications d'échec par GitHub).
- Le runner télécharge depuis la connexion domestique, découpe, calcule, publie, puis supprime.
- **Calcul** : sur le processeur de l'ordinateur par défaut. Un résumé de 13 min échantillonné à 10 i/s fait ~8 000 images ; RT-DETR r50 sur processeur devrait tourner à 1 à 3 i/s (estimation à mesurer), soit 1 à 2 h la nuit, acceptable. Si l'ordinateur a une carte graphique, c'est quelques minutes.
- **Repli** si l'ordinateur est éteint : le travail reste dans la file et repart au prochain passage ; au-delà de 3 jours, une alerte.

Alternatives écartées (à rouvrir si besoin) :

| Option | Pour | Contre |
| --- | --- | --- |
| Colab piloté (MCP Colab) | GPU gratuit, carnet déjà prêt | Pas de planification sans navigateur ouvert, IP bloquée par YouTube |
| Kaggle (30 h GPU/semaine, API `kaggle kernels push`) | GPU gratuit, lançable par API | IP bloquée : il faut y envoyer la vidéo (jeu de données privé), plus de pièces mobiles |
| Serveur payant (VPS + proxy résidentiel) | Toujours allumé | Contraire à la règle des 0 € |

Hybride possible plus tard : le runner télécharge et découpe, Kaggle calcule sur GPU, le runner publie.

### Cycle de vie d'une vidéo

```
repérée ─▶ téléchargée ─▶ découpée (plans larges) ─▶ analysée ─▶ vérifiée ─▶ archivée (Drive) ─▶ publiée (commande `publier`)
                │                                                    │
                └──────────────── vidéo supprimée ◀──────────────────┘ (toujours, même en échec)
```

- L'état de chaque vidéo est tenu dans `info-rugby-vision/etat/travaux.json` (commité par le runner) : jamais deux traitements, relance possible d'une étape.
- **Suppression garantie** : la vidéo vit dans un dossier provisoire supprimé en fin de travail (`finally`), réussite, échec ou annulation. Si l'ordinateur s'éteint en plein calcul, le passage suivant commence par tout purger, et le workflow purge encore à la fin. Les tests du moteur vérifient chaque cas, y compris un processus tué net.
- **Vérification automatique** avant publication : accord des lignes > seuil, erreur de reprojection < 0,5 m, au moins N joueurs par image. Un essai qui échoue est écarté et noté, pas publié.

### Découpage d'un résumé en actions

Jalon 2 du moteur : coupures de plan (déjà dans `vdd/plans.py`), ralentis et gros plans écartés (Gemini), chrono et score incrustés lus à l'écran pour dater chaque plan en minute de match et le rattacher à l'action du Fil du match.

## 4. Stockage

| Donnée | Où | Pourquoi |
| --- | --- | --- |
| Vidéos | Disque du runner, temporaire | Jamais gardées (ADR 0005) |
| Positions brutes (10 i/s) | Google Drive `vue-du-dessus/<espnId>/` | 15 Go gratuits, déjà utilisé par le carnet, lisible par Colab et par Claude (connecteur Drive) |
| Modèles (poids) | Google Drive `vue-du-dessus/modeles/` | Déjà en place (`DetecteurRTDETR(dossier=…)`) |
| État des travaux | `info-rugby-vision/etat/` | Petit, versionné, lisible dans GitHub |
| Positions allégées et analyses | `info-rugby/public/vdd/` | Servies par GitHub Pages |

## 5. Analyses et apprentissage automatique

Par ordre de mise en œuvre, du plus sûr au plus ambitieux :

1. **Mesures géométriques** (sans apprentissage) sur les positions : distance, vitesse de pointe, carte d'occupation, largeur et hauteur de la ligne de défense, nombre de joueurs dans un rayon du ballon.
   - **Premier lot en place** (24 décembre 2026, `vdd/statistiques.py`), par essai : distance à la ligne au départ, largeur balayée par le ballon, meilleure avancée en 2 à 5 s, largeur de la défense au départ. Affichées dans le lecteur, arrondies à 5 m.
   - **Écartés pour l'instant** : vitesse de pointe et distance par joueur. Les sprints sont filmés en plan serré, où l'étalonnage suit la caméra, et la plupart des joueurs y sont hors champ. La carte d'occupation attend plusieurs essais par Match.
2. **Phases de jeu** : d'abord Gemini sur quelques images de chaque plan (déjà prévu), puis un classifieur léger (scikit-learn) entraîné sur ces étiquettes à partir des positions seules, pour ne plus dépendre de Gemini.
3. **Fiches de course et Trajectoires types** (jalon 3) : apprises sur les moments où les joueurs sont vus, base des Positions estimées.
4. **Identité des joueurs** (jalon 4) : lecture des numéros, poste attendu, événements du Fil du match.

Les modèles restent sous licence permissive et s'entraînent sur processeur ou sur GPU gratuit. Les jeux d'étiquettes vivent dans Drive.

## 6. Côté site

- Le lecteur Vue du dessus (aujourd'hui `vdd/lecteur.html`) devient un composant Astro d'info-rugby, chargé à la demande depuis « Vue du dessus » sur une carte du Fil du match (`VueDuDessus.astro`, `src/scripts/vue-du-dessus.ts`).
- Les analyses s'affichent sur la page match, seulement quand `public/vdd/<espnId>.json.gz` existe.

## 7. Outils pour avancer avec Claude Code

Mis en place avec cette architecture (skills dans les deux dépôts, `.mcp.json` Colab dans info-rugby-vision).

### Skills (`.claude/skills/`)

| Dépôt | Skill | Rôle |
| --- | --- | --- |
| info-rugby-vision | `analyser-un-resume` | Lancer le moteur sur une vidéo ou un extrait, lire le compte rendu, juger les images de contrôle |
| info-rugby-vision | `verifier-etalonnage` | Procédure visuelle : lignes reprojetées, erreur, dérive, comment corriger les repères |
| info-rugby-vision | `ajouter-une-brique` | Vérifier la licence d'une dépendance **et** de ses poids, compléter `LICENCES.md` |
| info-rugby-vision | `installer-le-runner` | Installer, vérifier et dépanner le runner auto-hébergé (ADR 0006) |
| info-rugby-vision | `piloter-colab` | Version skill des consignes `docs/consignes-claude-code-local.md` (MCP Colab) |
| les deux | `format-positions` | Faire évoluer `vdd-positions` des deux côtés : schéma, validation, lecteur, tests |
| info-rugby | `integrer-vue-du-dessus` | Brancher des positions publiées dans la page match et le Fil du match |
| les deux | `grilling`, `domain-modeling` | Déjà présents dans info-rugby ; copiés dans info-rugby-vision |

### Connecteurs et serveurs MCP

| Outil | Pour | État |
| --- | --- | --- |
| Google Drive | Lire positions brutes, comptes rendus, captures | Déjà connecté au projet |
| MCP Colab (`googlecolab/colab-mcp`) | Piloter le carnet depuis une session locale | Documenté, à installer sur l'ordinateur |
| GitHub (`gh`) | PR, workflows, état du runner | Disponible |
| Playwright | Captures du site et du lecteur pour vérifier un rendu | Disponible dans les sessions cloud |

## 8. Décisions à prendre (futurs ADR)

1. ~~Où tourne le moteur autonome~~ : runner auto-hébergé sur l'ordinateur d'Alexis, **décidé** (ADR 0006).
2. ~~Format `vdd-positions` v2~~ allégé et publié : **décidé** (ADR 0008).
3. **Stockage des positions brutes** : Google Drive (proposé) ou Releases du dépôt privé.
4. **Numérotation des ADR** : deux branches non fusionnées créent chacune un ADR 0005 (`claude/maquette-fil-du-match` : Vue du dessus ; `claude/adoring-dijkstra-23o6b8` : Portraits). À renuméroter avant fusion.

## 9. Feuille de route

Ordre décidé par Alexis le 15 décembre 2026 :

1. **Preuve de concept sur Colab** (GPU gratuit), en attendant l'ordinateur puissant : le carnet `jalon1-un-essai.ipynb` piloté par Claude Code via le MCP Colab, sur l'extrait déjà déposé dans `Mon Drive/vue-du-dessus/extrait.mp4`.
2. **Travail sur le moteur** à partir des comptes rendus de ce PoC (étalonnage, suivi, équipes), puis jalon 2.
3. **Acquisition des vidéos**, qui ne demande pas de gros GPU. Piste à étudier : une **extension Chrome qui capture l'écran** pendant la lecture du résumé (API `tabCapture` / `MediaRecorder`), envoie l'extrait dans Drive, puis le moteur le traite. Elle contourne le blocage de `yt-dlp` sans serveur. À vérifier : qualité et cadence de la capture, droits (même règle qu'ADR 0005 : recherche privée, vidéo supprimée après calcul), automatisation sans intervention.
4. **Runner auto-hébergé** (ADR 0006) quand l'ordinateur puissant est disponible.
