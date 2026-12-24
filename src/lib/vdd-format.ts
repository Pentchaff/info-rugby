// Vue du dessus : format publié par le moteur (« vdd-positions », version 2, schemas/vdd-positions-v2.schema.json).
// Partagé entre le build (src/lib/vdd.ts) et le lecteur du navigateur (src/scripts/vue-du-dessus.ts).
import type { MatchAction } from './types';

/** Une trajectoire continue : première valeur en décimètres, puis écarts d'une image à l'autre. */
export interface Trajectoire {
  from: number; // première image
  x: number[];
  y: number[];
  seen: number[]; // nombres d'images successifs vu, estimé, vu…
}
/** Un plan de caméra analysé. */
export interface PlanVdd {
  videoId: string | null;
  start: number;
  frames: number;
  cuts?: number[];
  camera: (number[] | null)[]; // zone filmée, en mètres
  players: (Trajectoire & { team: 'home' | 'away'; track: number })[];
  ball: Trajectoire[];
}
/** Mesures d'un essai, en mètres et secondes (vdd/statistiques.py du moteur). Champ absent : pas assez sûr. */
export interface StatsVdd {
  ballStart?: number; // distance à la ligne d'essai attaquée, au départ
  ballWidth?: number; // largeur balayée par le ballon
  bestGain?: { metres: number; seconds: number };
  defenceWidth?: number; // au départ
}
export interface DocVdd {
  format: 'vdd-positions';
  version: 2;
  match: string;
  fps: number;
  pitch: { length: number; width: number; inGoal: number }; // décimètres
  colors: Record<'home' | 'away', [string, string]>;
  actions: { action: MatchAction; sequences: PlanVdd[]; stats?: StatsVdd }[];
}

export const lisible = (d: any): d is DocVdd => d?.format === 'vdd-positions' && d.version === 2 && Array.isArray(d.actions);

/** Écarts en décimètres → positions en mètres. */
export function positions(ecarts: number[]): number[] {
  let v = 0;
  return ecarts.map((e) => (v += e) / 10);
}

/** Les positions sont justes à 3 m près environ : afficher au mètre promettrait trop. */
export const a5pres = (metres: number): number => Math.round(metres / 5) * 5;

/** Longueurs « vu, estimé, vu… » → 1 (vu) ou 0 (estimé) par image. */
export const vus = (longueurs: number[]): number[] => longueurs.flatMap((n, k) => Array<number>(n).fill(k % 2 ? 0 : 1));

/**
 * Retrouve dans le Fil l'Action d'une Vue du dessus. ESPN corrige parfois une minute ou un Joueur après coup :
 * l'équipe, le type et le score suffisent, le reste ne sert qu'à départager.
 */
export function retrouver(a: MatchAction, fil: MatchAction[]): MatchAction | null {
  const ecart = (b: MatchAction) => (b.playerId === a.playerId ? 0 : 1000) + Math.abs(b.minute - a.minute);
  return (
    fil
      .filter((b) => b.side === a.side && b.type === a.type && b.score[0] === a.score[0] && b.score[1] === a.score[1])
      .sort((b, c) => ecart(b) - ecart(c))[0] ?? null
  );
}
