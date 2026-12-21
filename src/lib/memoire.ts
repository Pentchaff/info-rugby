// Index du Jeu de mémoire (SPEC §11.9) : pour chaque équipe, les Joueurs de l'effectif de la saison
// qui ont un Portrait (ADR 0007). Les favoris sont sur l'appareil : le filtre se fait côté navigateur.
import { matchById, playerPosition, players, portraitPage, portraitUrl, teams } from './data';
import { i18n, type Lang } from './i18n';

const AVANTS = new Set(['Pilier', 'Talonneur', '2e ligne', '3e ligne aile', '3e ligne centre', 'Avant']);
const ORDER = ['Pilier', 'Talonneur', '2e ligne', '3e ligne aile', '3e ligne centre', 'Avant', 'Demi de mêlée', "Demi d'ouverture", 'Centre', 'Ailier', 'Arrière', 'Trois-quarts'];

export interface MemoireJoueur {
  id: string;
  n: string; // nom
  p: string | null; // poste, dans la langue de la page
  g: 'av' | 'ar' | null; // avants ou arrières, pour des propositions plausibles
  img: string; // vignette Commons
  src: string; // page du fichier sur Commons
  c: string; // attribution : auteur · licence
}
export interface MemoireEquipe {
  id: string;
  n: string;
  logo: string | null;
  national: boolean;
  j: string[]; // Joueurs avec Portrait, rangés par poste puis par nombre de matchs
}

export function memoireIndex(lang: Lang) {
  const L = i18n(lang);
  const joueurs: Record<string, MemoireJoueur> = {};
  const parEquipe = new Map<string, { id: string; rank: number; n: number }[]>();
  for (const p of Object.values(players)) {
    const img = portraitUrl(p, 360);
    if (!img || !p.portrait) continue;
    const pos = playerPosition(p);
    const counts = new Map<string, number>();
    for (const a of p.appearances) if (matchById.has(a.matchId)) counts.set(a.teamId, (counts.get(a.teamId) ?? 0) + 1);
    if (counts.size === 0) continue;
    joueurs[p.id] = {
      id: p.id,
      n: p.name,
      p: L.pos(pos),
      g: pos ? (AVANTS.has(pos) ? 'av' : ORDER.includes(pos) ? 'ar' : null) : null,
      img,
      src: portraitPage(p)!,
      c: [p.portrait.author, p.portrait.license].filter(Boolean).join(' · '),
    };
    const rank = ORDER.indexOf(pos ?? '');
    for (const [teamId, n] of counts) {
      const list = parEquipe.get(teamId) ?? [];
      list.push({ id: p.id, rank: rank < 0 ? 99 : rank, n });
      parEquipe.set(teamId, list);
    }
  }
  const equipes: MemoireEquipe[] = [];
  for (const [teamId, list] of parEquipe) {
    const t = teams[teamId];
    if (!t) continue;
    list.sort((a, b) => a.rank - b.rank || b.n - a.n || joueurs[a.id].n.localeCompare(joueurs[b.id].n));
    const local = L.localTeam(t);
    equipes.push({ id: t.id, n: local.name, logo: t.logo, national: t.national, j: list.map((x) => x.id) });
  }
  equipes.sort((a, b) => b.j.length - a.j.length || a.n.localeCompare(b.n));
  return { equipes, joueurs };
}
export type MemoireIndex = ReturnType<typeof memoireIndex>;
