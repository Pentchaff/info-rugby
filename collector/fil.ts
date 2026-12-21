// Fil du match : chronologie ESPN → Actions avec le score après chacune (SPEC §11.1).
import type { RawAction } from './espn.ts';
import type { ActionType, MatchAction } from '../src/lib/types.ts';

const POINTS: Partial<Record<ActionType, number>> = { try: 5, penaltyTry: 7, conversion: 2, penalty: 3, drop: 3 };

/**
 * Construit le Fil du match, ou null s'il ne serait pas fiable : chronologie absente,
 * Action de score sans équipe reconnue, ou score final différent de celui du Match.
 */
export function buildFil(raw: RawAction[], homeId: string, awayId: string, final: [number | null, number | null]): MatchAction[] | null {
  if (!raw.length || final[0] === null || final[1] === null) return null;
  const sideOf = (teamId: string) => (teamId === homeId ? 'home' : teamId === awayId ? 'away' : null);
  const sorted = raw
    .map((a, i) => ({ a, i }))
    .sort((x, y) => x.a.period - y.a.period || x.a.clock - y.a.clock || x.i - y.i)
    .map((x) => x.a);

  const out: (MatchAction & { clock: number })[] = [];
  const computed: [number, number] = [0, 0];
  const espn: ([number, number] | null)[] = [];
  for (const a of sorted) {
    const side = sideOf(a.teamId);
    const pts = POINTS[a.type] ?? 0;
    if (!side) {
      if (pts) return null; // des points qu'on ne sait pas attribuer : pas de Fil plutôt qu'un Fil faux
      continue;
    }
    computed[side === 'home' ? 0 : 1] += pts;
    espn.push(a.score);
    out.push({
      minute: a.minute,
      ...(a.added ? { added: a.added } : {}),
      period: a.period,
      side,
      type: a.type,
      playerId: a.playerId,
      score: [computed[0], computed[1]],
      clock: a.clock,
    });
  }
  if (!out.length) return null;

  // Score : celui qu'on recalcule s'il tombe juste, sinon celui d'ESPN s'il tombe juste.
  const same = (s: readonly (number | null)[]) => s[0] === final[0] && s[1] === final[1];
  if (!same(computed)) {
    if (!espn.some(Boolean)) return null;
    let last: [number, number] = [0, 0];
    out.forEach((x, k) => {
      last = espn[k] ?? last;
      x.score = [last[0], last[1]];
    });
    if (!same(last)) return null;
  }

  // Remplacements : une entrée est appariée à la sortie de la même équipe au même instant (à 2 s près).
  const used = new Set<number>();
  for (const tol of [0, 2]) {
    out.forEach((x) => {
      if (x.type !== 'on' || x.replaces) return;
      const k = out.findIndex((y, j) => !used.has(j) && y.type === 'off' && y.side === x.side && y.playerId && Math.abs(y.clock - x.clock) <= tol);
      if (k < 0) return;
      used.add(k);
      x.replaces = out[k].playerId!;
    });
  }
  return out.map(({ clock: _c, ...x }) => x);
}
