// Index de la Recherche (joueurs et équipes), dans la langue de la page.
import { matchById, playerPosition, playerTeams, players, teams } from './data';
import { i18n, type Lang } from './i18n';

export function searchIndex(lang: Lang) {
  const L = i18n(lang);
  const { t } = L;
  return [
    ...Object.values(teams).map((x) => {
      const local = L.localTeam(x);
      // En japonais, le nom français reste cherchable (« France » comme « フランス »).
      const alias = local.name === x.name ? x.espnName : `${x.espnName} ${x.name}`;
      return { k: 'e', id: x.id, n: local.name, a: alias, s: x.national ? t('Sélection', '代表') : t('Club', 'クラブ') };
    }),
    ...Object.values(players)
      .filter((p) => p.appearances.some((a) => matchById.has(a.matchId)))
      .map((p) => {
        const { club, nation } = playerTeams(p);
        const teamName = club?.name ?? (nation ? L.localTeam(nation).name : undefined);
        return { k: 'j', id: p.id, n: p.name, s: [L.pos(playerPosition(p)), teamName].filter(Boolean).join(' · ') };
      }),
  ];
}
