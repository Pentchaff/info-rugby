// Pages pré-générées des matchs, équipes et joueurs : partagées par la version française (racine)
// et la version japonaise (/ja/), qui réutilise les mêmes composants de page.
import { matchById, matches, players, teams } from './data';

export const matchPaths = () => matches.map((m) => ({ params: { id: m.id }, props: { match: m } }));
export const teamPaths = () => Object.values(teams).map((t) => ({ params: { id: t.id }, props: { team: t } }));
export const playerPaths = () =>
  Object.values(players)
    .filter((p) => p.appearances.some((a) => matchById.has(a.matchId)))
    .map((p) => ({ params: { id: p.id }, props: { player: p } }));
