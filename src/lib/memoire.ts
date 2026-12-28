// Index du Jeu de mémoire (SPEC §11.9) : pour chaque équipe, les Joueurs de l'effectif de la saison
// (Feuilles de match, plus la sélection en cours du Parcours) qui ont un Portrait (ADR 0007). Les favoris sont sur l'appareil : le filtre se fait côté navigateur.
import { cleanTeamLabel, keyOf, matchById, playerPosition, players, portraitPage, portraitUrl, teams } from './data';
import { i18n, type Lang } from './i18n';

// Sélections par nom français normalisé, pour relier le Parcours Wikidata (« équipe de France de rugby à XV »).
const SELECTIONS = new Map(Object.values(teams).filter((t) => t.national).map((t) => [keyOf(t.name), t.id]));

/**
 * Sélection actuelle d'après le Parcours Wikidata : une sélection à XV senior encore en cours.
 * Elle complète les Feuilles de match, car un international qui n'a pas joué un Match collecté
 * de sa sélection cette saison (par exemple Colombe en décembre 2026) manquerait sinon à l'effectif.
 */
function selectionsEnCours(p: (typeof players)[string]): string[] {
  const out: string[] = [];
  for (const e of p.wikidata?.parcours ?? []) {
    if (!e.national || e.end !== null || !/^équipe .+ de rugby à XV$/i.test(e.team.trim())) continue;
    const id = SELECTIONS.get(keyOf(cleanTeamLabel(e.team).name));
    if (id) out.push(id);
  }
  return out;
}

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
    for (const id of selectionsEnCours(p)) if (!counts.has(id)) counts.set(id, 0);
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
