// File du moteur de vision (docs/architecture.md §2) : les Résumés longs des Matchs terminés, écrits dans
// data/videos.json. Uniquement des liens publics. Le moteur (dépôt privé) vérifie lui-même la durée, que les
// flux RSS de YouTube ne donnent pas, et tient l'état de chaque vidéo de son côté.
import { normName } from './wikidata.ts';
import type { Match, Team } from '../src/lib/types.ts';

export interface VideoTeam {
  name: string;
  /** [principale, secondaire] de config/couleurs.json ; null si inconnues. */
  colors: [string, string] | null;
}

export interface VideoEntry {
  espnId: string;
  competition: string;
  videoId: string;
  url: string;
  title: string;
  publishedAt: string;
  home: VideoTeam;
  away: VideoTeam;
}

/** Directs et matchs entiers, que les Chaînes officielles publient sous des titres proches des résumés. */
const NOT_HIGHLIGHTS = /\blive\b|\bfull (match|replay)\b|\ben direct\b|\bmatch (complet|entier)\b/i;

/** Résumés à analyser, du plus récent au plus ancien. */
export function videosToAnalyse(matches: Match[], teams: Record<string, Team>, colors: Record<string, [string, string]>): VideoEntry[] {
  const team = (id: string): VideoTeam => {
    const t = teams[id];
    return { name: t?.name ?? '', colors: (t && colors[normName(t.espnName)]) ?? null };
  };
  return matches
    .flatMap((m) =>
      m.status === 'final' && m.resume && !NOT_HIGHLIGHTS.test(m.resume.title)
        ? [{
            espnId: m.id,
            competition: m.competition,
            videoId: m.resume.videoId,
            url: `https://www.youtube.com/watch?v=${m.resume.videoId}`,
            title: m.resume.title,
            publishedAt: m.resume.publishedAt,
            home: team(m.home.teamId),
            away: team(m.away.teamId),
          }]
        : [],
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.espnId.localeCompare(b.espnId));
}
