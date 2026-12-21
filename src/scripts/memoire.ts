// Jeu de mémoire (SPEC §11.9) : boîtes de Leitner stockées sur l'appareil, tirage des questions.
import { KEYS, get, set } from './storage';

/** Boîte d'un Joueur : 0 (à revoir) à 4 (bien retenu). Un Joueur est « retenu » à partir de la boîte 3. */
export interface Fiche { b: number; d: number }
export type Memoire = Record<string, Fiche>;
export const BOITE_MAX = 4;
export const RETENU = 3;

export const lireMemoire = (): Memoire => get<Memoire>(KEYS.memoire, {});
export const ecrireMemoire = (m: Memoire) => set(KEYS.memoire, m);

/** Bonne réponse : boîte suivante. Erreur : retour à la boîte 0. */
export function noter(m: Memoire, id: string, ok: boolean): Fiche {
  const prev = m[id]?.b ?? -1;
  const f = { b: ok ? Math.min(BOITE_MAX, prev + 1) : 0, d: Date.now() };
  m[id] = f;
  return f;
}

export const retenus = (m: Memoire, ids: string[]) => ids.filter((id) => (m[id]?.b ?? -1) >= RETENU).length;

export function melanger<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/**
 * Tire une série de n Joueurs sans remise : les Joueurs jamais vus et ceux des petites boîtes
 * sortent plus souvent (poids 2^(4 - boîte) ; jamais vu : poids 8).
 */
export function tirerSerie(ids: string[], m: Memoire, n: number): string[] {
  const reste = ids.map((id) => ({ id, w: m[id] ? 2 ** (BOITE_MAX - m[id].b) : 8 }));
  const out: string[] = [];
  while (out.length < n && reste.length) {
    let x = Math.random() * reste.reduce((s, r) => s + r.w, 0);
    let i = 0;
    while (i < reste.length - 1 && (x -= reste[i].w) > 0) i++;
    out.push(reste.splice(i, 1)[0].id);
  }
  return out;
}

/** k leurres pour une question : même ligne (avants ou arrières) d'abord, pour que ce soit plausible. */
export function leurres(cible: string, ids: string[], ligne: (id: string) => string | null, k = 3): string[] {
  const autres = melanger(ids.filter((id) => id !== cible));
  const g = ligne(cible);
  const proches = g ? autres.filter((id) => ligne(id) === g) : [];
  return [...proches, ...autres.filter((id) => !proches.includes(id))].slice(0, k);
}
