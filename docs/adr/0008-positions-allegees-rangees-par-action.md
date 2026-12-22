# Positions allégées, un fichier par Match rangé par Action du Fil du match

Le site reçoit du moteur un seul fichier par Match, `public/vdd/<espnId>.json.gz` (`vdd-positions` version 2, schéma dans `schemas/`). Il est rangé par Action, et chaque Action y porte une copie de sa ligne du Fil du match : le site la retrouve par l'équipe, le type et le score, même si ESPN corrige ensuite la minute ou le Joueur. Pour alléger : 5 images/s, décimètres entiers, écarts d'une image à l'autre. L'essai Lions – Toulouse (22 s) passe ainsi de 580 Ko à 6 Ko.

C'est le moteur qui rattache un plan à une Action, d'après le chrono et le score incrustés par le diffuseur. Les deux doivent coller, et l'ordre du match être respecté ; sinon le plan n'est pas publié. On préfère une carte sans Vue du dessus à une Vue du dessus sous la mauvaise carte. On écarte un rattachement par Gemini à partir de la description des actions (comme les Passages, SPEC §11.10) : plus difficile à vérifier.

En contrepartie : les plans sans bandeau à l'écran (ralentis, certains montages) ne sont jamais rattachés, et le navigateur doit savoir décompresser le gzip (Safari 16.4 et suivants).
