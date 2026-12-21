# info-rugby

App web pour suivre le rugby à XV : calendrier, où regarder en France, scores, résumés vidéo, joueurs.

**Site :** https://pentchaff.github.io/info-rugby/

- Intention : [`intent.md`](intent.md) · cahier des charges (V1, V2 au §11, Vue du dessus au §12) : [`docs/SPEC.md`](docs/SPEC.md) · architecture : [`docs/architecture.md`](docs/architecture.md) · vocabulaire : [`GLOSSARY.md`](GLOSSARY.md) · décisions : [`docs/adr/`](docs/adr/) · skills Claude Code : [`.claude/skills/`](.claude/skills/)

## Fonctionnement

- Site statique (Astro) publié sur GitHub Pages.
- Version japonaise sous `/ja/` (bouton « 日本語 » en haut de chaque page) : mêmes pages, heures du Japon, noms japonais des sélections et des postes. Les textes japonais sont écrits à côté du français, avec `t('Texte', '日本語')` (`src/lib/i18n.ts`, `src/scripts/lang.ts`).
- Le workflow [`.github/workflows/site.yml`](.github/workflows/site.yml) tourne toutes les 15 min : le collecteur (`collector/`) récupère les données (ESPN, Wikidata, flux RSS YouTube) dans `data/`, puis le site est régénéré et redéployé.
- La recherche des diffuseurs se fait sur le téléphone, avec la clé Gemini de chacun (écran Réglages).

## Réglages à la main (dans `config/`)

| Fichier | Rôle |
| --- | --- |
| `corrections-diffusion.json` | Corriger le diffuseur d'un match (l'identifiant est affiché en bas de la page du match) |
| `competitions.json` | Compétitions suivies, identifiants ESPN, diffuseur habituel |
| `youtube.json` | Chaînes officielles utilisées pour les résumés |
| `teams.json` | Noms français des équipes et alias pour reconnaître les vidéos |

## Développement

```sh
npm install
npx tsx scripts/make-fixtures.ts          # données fictives (sans réseau)
DATA_DIR=fixtures/data npm run dev
npm run collect -- full                   # collecte réelle (nécessite l'accès à ESPN, Wikidata, YouTube)
npm run check                             # vérification TypeScript (après `npx astro sync`)
```
