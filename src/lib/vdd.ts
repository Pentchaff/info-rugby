// Vues du dessus publiées par le moteur dans public/vdd/, lues au build pour savoir quelles cartes en ont une.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { MatchAction } from './types';
import { lisible, retrouver } from './vdd-format';

/** Action du Fil → son rang dans le fichier du Match. Vide sans fichier, ou s'il est illisible : la page reste comme avant. */
export function vuesDuMatch(matchId: string, fil: MatchAction[]): Map<MatchAction, number> {
  const vues = new Map<MatchAction, number>();
  const chemin = resolve(process.cwd(), 'public/vdd', `${matchId}.json.gz`);
  if (!existsSync(chemin)) return vues;
  try {
    const doc: unknown = JSON.parse(gunzipSync(readFileSync(chemin)).toString('utf8'));
    if (!lisible(doc)) throw new Error('format inconnu');
    doc.actions.forEach(({ action }, i) => {
      const a = retrouver(action, fil);
      if (a && !vues.has(a)) vues.set(a, i);
    });
  } catch (e) {
    console.warn(`Vue du dessus ignorée (${matchId}) : ${(e as Error).message}`);
  }
  return vues;
}
