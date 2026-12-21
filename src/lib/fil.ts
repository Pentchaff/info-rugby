// Fil du match (SPEC §11.1) : regroupe les Actions en cartes et calcule ce que l'écran affiche.
// Tout est calculé au build : le JavaScript client ne fait que suivre le défilement.
import type { MatchAction } from './types';

export type Side = 'home' | 'away';

interface Base {
  side: Side;
  minute: number;
  added?: number;
  period: number;
  score: [number, number];
}
export type FilItem =
  | (Base & { kind: 'try'; action: MatchAction; conv: MatchAction | 'missed' | null; nth: number; points: number })
  | (Base & { kind: 'kick'; action: MatchAction; points: number })
  | (Base & { kind: 'card'; action: MatchAction; until: number | null; onField: number })
  | (Base & { kind: 'subs'; pairs: { on?: string; off?: string; sentOff: boolean }[]; back: boolean; onField: number });

/** Une étape du Fil : une carte, ou un séparateur (coup d'envoi, mi-temps, fin). */
export type FilStep =
  | { step: 'sep'; label: 'kickoff' | 'half' | 'end'; minute: number; score: [number, number]; onField: [number, number] }
  | { step: 'item'; item: FilItem; sameMinute: boolean; onField: [number, number]; down: { home: 'y' | 'r' | null; away: 'y' | 'r' | null } };

const isSub = (a: MatchAction) => a.type === 'on' || a.type === 'off';
const scoring = (a: MatchAction) => ['try', 'penaltyTry', 'conversion', 'missedConversion', 'penalty', 'drop'].includes(a.type);
const POINTS: Record<string, number> = { try: 5, penaltyTry: 7, conversion: 2, penalty: 3, drop: 3 };

/** Fenêtres d'infériorité numérique : jaune 10 min ; rouge jusqu'à l'entrée d'un remplaçant sans sortie appariée, sinon jusqu'à la fin. */
export function cardWindows(actions: MatchAction[], end: number) {
  return actions
    .filter((a) => a.type === 'yellow' || a.type === 'red')
    .map((a) => {
      let to = end;
      if (a.type === 'yellow') to = Math.min(end, a.minute + 10);
      else {
        const back = actions.find((b) => b.type === 'on' && b.side === a.side && !b.replaces && b.minute > a.minute);
        if (back) to = back.minute;
      }
      return { side: a.side, type: a.type === 'yellow' ? ('y' as const) : ('r' as const), from: a.minute, to, action: a };
    });
}

export function buildSteps(actions: MatchAction[], finalScore: [number, number]): FilStep[] {
  const end = Math.max(80, ...actions.map((a) => a.minute));
  const windows = cardWindows(actions, end);
  const onField = (side: Side, m: number) => 15 - windows.filter((w) => w.side === side && w.from <= m && m < w.to).length;
  const both = (m: number): [number, number] => [onField('home', m), onField('away', m)];
  const downAt = (side: Side, m: number) => {
    const ws = windows.filter((w) => w.side === side && w.from <= m && m < w.to);
    return ws.length ? (ws.some((w) => w.type === 'y') ? 'y' : 'r') : null;
  };

  // 1. Cartes
  const items: FilItem[] = [];
  const used = new Set<MatchAction>();
  const triesBy = new Map<string, number>();
  actions.forEach((a, i) => {
    if (used.has(a)) return;
    const base = { side: a.side, minute: a.minute, ...(a.added ? { added: a.added } : {}), period: a.period, score: a.score };
    if (a.type === 'try') {
      // La transformation : prochaine Action de score, si elle est de la même équipe.
      const next = actions.slice(i + 1).find(scoring);
      let conv: MatchAction | 'missed' | null = null;
      if (next && next.side === a.side && (next.type === 'conversion' || next.type === 'missedConversion')) {
        conv = next;
        used.add(next);
      } else conv = 'missed';
      const nth = (triesBy.get(a.playerId ?? '') ?? 0) + 1;
      if (a.playerId) triesBy.set(a.playerId, nth);
      const ok = conv !== 'missed' && conv?.type === 'conversion';
      items.push({ ...base, kind: 'try', action: a, conv, nth, points: ok ? 7 : 5, score: ok ? (conv as MatchAction).score : a.score });
    } else if (a.type === 'penaltyTry' || a.type === 'penalty' || a.type === 'drop' || a.type === 'conversion' || a.type === 'missedConversion') {
      items.push({ ...base, kind: 'kick', action: a, points: POINTS[a.type] ?? 0 });
    } else if (a.type === 'yellow' || a.type === 'red') {
      const w = windows.find((x) => x.action === a)!;
      items.push({ ...base, kind: 'card', action: a, until: w.to >= end && a.type === 'red' ? null : w.to, onField: onField(a.side, a.minute) });
    } else if (isSub(a)) {
      // Tous les changements de l'équipe à cette minute dans une même carte.
      const group = actions.filter((b) => isSub(b) && b.side === a.side && b.minute === a.minute && b.period === a.period && !used.has(b));
      group.forEach((b) => used.add(b));
      const ons = group.filter((b) => b.type === 'on');
      const reds = new Set(actions.filter((r) => r.type === 'red' && r.side === a.side).map((r) => r.playerId));
      const pairs = ons.map((b) => ({ on: b.playerId ?? undefined, off: b.replaces, sentOff: false }));
      group.filter((b) => b.type === 'off' && !ons.some((o) => o.replaces === b.playerId)).forEach((b) => pairs.push({ on: undefined, off: b.playerId ?? undefined, sentOff: false }));
      // Entrée sans sortie après un rouge : le remplaçant qui ramène l'équipe à 15 (rouge de 20 min).
      const back = ons.some((b) => !b.replaces) && windows.some((w) => w.side === a.side && w.type === 'r' && w.to === a.minute);
      if (back) pairs.forEach((p) => { if (p.on && !p.off) p.sentOff = reds.size > 0; });
      items.push({ ...base, kind: 'subs', pairs, back, onField: onField(a.side, a.minute) });
    }
  });

  // 2. Étapes, avec les séparateurs
  const steps: FilStep[] = [{ step: 'sep', label: 'kickoff', minute: 0, score: [0, 0], onField: [15, 15] }];
  let prevMinute: number | null = null;
  let last: [number, number] = [0, 0];
  items.forEach((it, k) => {
    if (it.period >= 2 && (k === 0 || items[k - 1].period < 2)) {
      steps.push({ step: 'sep', label: 'half', minute: 40, score: last, onField: both(40) });
      prevMinute = null;
    }
    steps.push({ step: 'item', item: it, sameMinute: prevMinute === it.minute, onField: both(it.minute), down: { home: downAt('home', it.minute), away: downAt('away', it.minute) } });
    prevMinute = it.minute;
    last = it.score;
  });
  if (!items.some((it) => it.period >= 2)) steps.push({ step: 'sep', label: 'half', minute: 40, score: last, onField: both(40) });
  steps.push({ step: 'sep', label: 'end', minute: end, score: finalScore, onField: [15, 15] });
  return steps;
}

/** Points de la courbe d'écart : [minute, domicile − extérieur] à chaque changement de score. */
export function gapCurve(actions: MatchAction[]): [number, number][] {
  const pts: [number, number][] = [[0, 0]];
  let prev = 0;
  for (const a of actions) {
    const d = a.score[0] - a.score[1];
    if (d !== prev) pts.push([a.minute, d]);
    prev = d;
  }
  return pts;
}

/** « 40+2' » ou « 7' ». */
export const minuteLabel = (m: number, added?: number) => (added ? `${m}+${added}'` : `${m}'`);

/** « Antoine Dupont » → « A. Dupont » ; « Jean-Baptiste Elissalde » → « J.-B. Elissalde ». */
export function shortName(name: string): string {
  const w = name.trim().split(/\s+/);
  if (w.length < 2) return name;
  return `${w[0].split('-').map((x) => x[0] + '.').join('-')} ${w.slice(1).join(' ')}`;
}

export function initials(name: string): string {
  const w = name.trim().split(/\s+/);
  return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}
