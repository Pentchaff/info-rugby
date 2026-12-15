# Intention : Info Rugby

> Comprendre un match de rugby d'un coup d'œil : quoi regarder, ce qui s'est passé, et **comment** ça s'est passé, vu du dessus.

Ce fichier dit **pourquoi** Info Rugby existe et **jusqu'où** va le MVP v1. Le détail des écrans est dans [`docs/SPEC.md`](docs/SPEC.md), le vocabulaire dans [`GLOSSARY.md`](GLOSSARY.md), les décisions dans [`docs/adr/`](docs/adr/), l'organisation technique dans [`docs/architecture.md`](docs/architecture.md).

## 1. Le problème

Les apps de rugby donnent le score, le calendrier et quelques chiffres (essais, plaquages). Aucune ne montre **le jeu lui-même** : où étaient les 30 joueurs quand l'essai s'est construit, comment la défense s'est ouverte, qui a couru où. Ces données existent (Stats Perform, Hawk-Eye) mais restent réservées aux clubs et aux diffuseurs.

Info Rugby veut reconstruire ce point de vue à partir de ce qui est gratuit : les vidéos officielles et les données publiques de match.

## 2. Pour qui

| Qui | Ce qu'il veut | Ce que ça implique |
| --- | --- | --- |
| **Le supporter familial** (utilisateur de référence de la V2 : supporter du Stade Toulousain et du XV de France, sur iPhone) | Savoir en 3 secondes quoi regarder, sur quelle chaîne, et ce qui s'est passé | Simplicité, français, mobile d'abord, aucun réglage obligatoire |
| **Le passionné de tactique** (le propriétaire, puis des proches) | Revoir un essai ou une séquence vu du dessus, comprendre les placements | La **Vue du dessus** et les analyses, lisibles sans la vidéo |
| **Plus tard : clubs amateurs, médias, arbitrage** | Des positions fiables et des statistiques de jeu | Positions brutes gardées dès maintenant, moteur vendable (licences permissives) |

## 3. Ce qui nous distingue

1. **La Vue du dessus** : chaque action rejouée sur un terrain vu de haut (joueurs des deux équipes, ballon, trajectoires), ouverte depuis le Fil du match. C'est la fonction phare.
2. **Un moteur qui tourne tout seul** : dès qu'un résumé officiel est publié, il est récupéré, analysé, puis la vidéo est supprimée. Personne n'a à lancer un carnet à la main.
3. **Des analyses tirées des positions**, pas seulement des feuilles de match : distances, vitesses, occupation du terrain, alignement défensif, phases de jeu.

## 4. MVP v1 « Analyse de match »

Le MVP v1 est atteint quand, pour les matchs du **Stade Toulousain en Champions Cup** dont le résumé long EPCR est en ligne :

1. **Acquisition autonome** : le résumé est repéré dans les 24 h qui suivent sa publication, téléchargé, découpé, analysé, puis la vidéo est **supprimée**, sans intervention humaine. Un échec est signalé et peut être relancé.
2. **Vue du dessus par essai** : chaque essai du résumé est rejouable dans l'app (joueurs vus, couleurs d'équipe, ballon quand il est détecté, zone filmée), calé sur la minute du Fil du match.
3. **Analyses de match** sur la page du match, calculées à partir des positions :
   - carte d'occupation du terrain par équipe ;
   - par essai : distance parcourue par l'attaque, vitesse de pointe, largeur de la ligne de défense ;
   - phases de jeu nommées (ruck, mêlée, touche, jeu au pied, jeu courant) sur la frise de l'action.
4. **Qualité** (repris du critère du pilote, SPEC §11) : au moins 7 essais sur 10 compréhensibles en Vue du dessus seule ; erreur de position sous 3 m environ quand les lignes sont visibles.
5. **Contraintes inchangées** : 0 €/mois, pas de comptes, français, mobile d'abord, aucune clé dans le dépôt public.

### Hors MVP v1 (non-objectifs)

- Les matchs complets (on se limite aux résumés longs officiels).
- Le nom des 30 joueurs (jalon 4) et les Suggestions de nom.
- Les Positions estimées des joueurs hors caméra (jalon 3) : seuls les joueurs vus sont affichés.
- Le traitement en direct ou quasi-direct.
- Toute redistribution de vidéo : on ne garde et ne publie que des positions et des chiffres.
- Les compétitions sans résumé long gratuit (Top 14 notamment).
- La monétisation, les comptes, l'arbitrage.

## 5. Principes

- **Les positions, pas les pixels.** La vidéo est une matière première jetable ; l'actif, ce sont les positions brutes (chaque image, horodatage, confiance) et le moteur.
- **La vision calcule, Gemini nomme.** Les positions viennent toujours de la vision classique ; un modèle multimodal ne sert qu'à classer (plans, lignes, phases) (ADR 0005).
- **Licences permissives seulement** dans le moteur (MIT, Apache, BSD), poids compris.
- **Échouer proprement.** Un essai mal étalonné est écarté et signalé plutôt que publié faux.
- **0 € tant qu'on n'a pas décidé autrement**, par un ADR.

## 6. Comment on saura que ça marche

- Le moteur traite seul tous les résumés EPCR de Toulouse de la saison, sans action manuelle pendant 4 semaines d'affilée.
- Le critère qualité du §4 est tenu sur le match pilote, puis sur 3 autres matchs.
- Le supporter familial ouvre « Revoir » sur un essai et dit qu'il a compris l'action.

## 7. Questions ouvertes

- Où tourne le moteur autonome, sachant que YouTube bloque les téléchargements depuis les serveurs (Colab, GitHub Actions) ? Proposition dans [`docs/architecture.md`](docs/architecture.md).
- Faut-il élargir aux Six Nations (World Rugby / Six Nations publient aussi des résumés longs) dès le MVP ?
- Ordre entre ce MVP et la V2 « compagnon du week-end » (échéance Six Nations 2027) : les deux partagent le Fil du match.
