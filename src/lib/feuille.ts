// Feuille de match (SPEC §11.2) : les autres Joueurs d'une équipe qui ont porté chaque numéro cette saison.
import type { LineupEntry, Player } from './types';

export interface PorteurDuNumero {
  playerId: string;
  matchs: number; // Matchs joués avec ce numéro, pour cette équipe
}

export type Porteurs = Map<string, PorteurDuNumero[]>;

const cle = (teamId: string, jersey: number) => `${teamId}:${jersey}`;

/** Porteurs de chaque numéro de chaque équipe, du plus au moins utilisé. `suivi` : le Match est suivi par l'app. */
export function porteursParNumero(players: Record<string, Player>, suivi: (matchId: string) => boolean): Porteurs {
  const porteurs: Porteurs = new Map();
  for (const p of Object.values(players)) {
    const matchs = new Map<string, number>();
    for (const a of p.appearances) {
      if (a.jersey === null || !suivi(a.matchId)) continue;
      const k = cle(a.teamId, a.jersey);
      matchs.set(k, (matchs.get(k) ?? 0) + 1);
    }
    for (const [k, n] of matchs) {
      const liste = porteurs.get(k) ?? [];
      liste.push({ playerId: p.id, matchs: n });
      porteurs.set(k, liste);
    }
  }
  for (const liste of porteurs.values()) liste.sort((a, b) => b.matchs - a.matchs || a.playerId.localeCompare(b.playerId));
  return porteurs;
}

/** Ceux qui ont porté ce numéro dans d'autres Matchs et ne sont pas sur cette Feuille de match. */
export function absentsDuNumero(porteurs: Porteurs, teamId: string, jersey: number | null, feuille: LineupEntry[]): PorteurDuNumero[] {
  if (jersey === null) return [];
  const presents = new Set(feuille.map((e) => e.playerId));
  return (porteurs.get(cle(teamId, jersey)) ?? []).filter((p) => !presents.has(p.playerId));
}
