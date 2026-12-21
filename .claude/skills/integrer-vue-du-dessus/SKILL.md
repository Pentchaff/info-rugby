---
name: integrer-vue-du-dessus
description: Brancher les positions publiées par le moteur de vision (public/vdd/*.json.gz) dans le site, le lecteur Vue du dessus, le Fil du match et les analyses de la page match. À utiliser pour tout travail côté site sur la Vue du dessus ou les analyses de match.
---

# Intégrer la Vue du dessus dans le site

Le moteur vit dans le dépôt privé `Pentchaff/info-rugby-vision`. Ce dépôt-ci ne fait que **lire** ce qu'il publie (`docs/architecture.md` §2, ADR 0006). Vocabulaire : `GLOSSARY.md` (Vue du dessus, Fil du match, Position estimée…).

## Ce que le site reçoit

- `public/vdd/<espnId>.json.gz` : `vdd-positions` allégé (v2), 5 images/s, découpé par action, avec `minute`, `phases`, `stats`. Le schéma fait foi dans `info-rugby-vision/schemas/` ; sa copie ici sert aux tests. Pour le faire évoluer, suis la skill `format-positions` du dépôt de vision.
- `data/videos.json` : écrit par la collecte, c'est la file des résumés longs à analyser. Ne pas y mettre autre chose que des liens publics.

## Règles

- **Aucune vidéo** sur le site, ni intégrée depuis Drive ni hébergée : seulement les positions et le lecteur. Le Résumé YouTube officiel reste intégré comme aujourd'hui (SPEC §7).
- Le lecteur est **chargé à la demande** (« Revoir » sur une carte du Fil du match, ou bouton sur la page match) : le JavaScript client reste limité (SPEC §4). Il dérive de `vdd/lecteur.html` du moteur.
- Un Match sans fichier `public/vdd/<espnId>.json.gz` affiche la page comme avant, sans message d'erreur.
- Mobile d'abord : vérifie sur une largeur d'iPhone (390 px) en clair et en sombre, et respecte « Réduire les animations ».
- Mode replay (SPEC §11.5) : le lecteur ne dévoile pas le score avant l'action rejouée.
- Les analyses (occupation, distances, vitesses, largeur de défense, phases) ne s'affichent que si le fichier les contient ; jamais de chiffre inventé ou extrapolé côté site.

## Vérifier

- `npx tsx scripts/make-fixtures.ts` doit produire aussi un petit fichier `public/vdd` fictif pour le développement sans réseau.
- `npm run check`, puis `DATA_DIR=fixtures/data npm run dev` et une capture Playwright de la page match avec le lecteur ouvert.
