// Passages vidéo (SPEC §11.10) : Gemini lit le Résumé YouTube et rend, pour chaque Action du Fil
// qu'il y voit, les secondes de l'action en direct puis de chacun de ses ralentis (les « angles »).
// La vidéo n'est jamais téléchargée : c'est Google qui la lit, et le site intègre le lecteur YouTube
// officiel calé sur ces secondes. Clé personnelle de l'appareil (ADR 0003), résultat gardé sur l'appareil.
import { callGemini, getKey, getModel } from './gemini';
import { get, set, KEYS } from './storage';

/** Une Action du Fil à retrouver dans le Résumé, décrite pour Gemini. */
export interface Cible {
  k: number;
  minute: string; // « 14' », « 40+2' »
  quoi: string; // « Essai de Antoine Dupont (France) »
  score: string; // score après l'Action, « 8 – 5 »
}

export interface Passage {
  debut: number; // secondes depuis le début de la vidéo
  fin: number;
  angle: 'direct' | 'ralenti';
}

export interface PassagesCache {
  at: number;
  model: string;
  actions: Record<number, Passage[]>;
}

const MAX_PASSAGE = 75; // s : au-delà, ce n'est plus le Passage d'une seule Action
const MARGE = 2; // s ajoutées avant le début, le lecteur cale sur une image clé

export const cachedPassages = (videoId: string) => get<PassagesCache | null>(KEYS.passages(videoId), null);

/** « 1:42 », « 01:02:03 », « 102 » ou 102 → secondes ; null si illisible. */
export function secondes(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null;
  if (typeof v !== 'string') return null;
  const p = v.trim().split(':');
  if (!p.length || p.length > 3 || p.some((x) => !/^\d+(\.\d+)?$/.test(x))) return null;
  return p.reduce((acc, x) => acc * 60 + Number(x), 0);
}

/**
 * Garde-fous sur la réponse de Gemini : bornes lisibles et dans l'ordre, passages courts, une seule
 * prise en direct par Action, et des Actions dont l'ordre dans la vidéo suit l'ordre du match
 * (plus longue sous-suite croissante : une Action « vue » au mauvais endroit est écartée).
 */
export function nettoyer(brut: unknown, ks: Set<number>): Record<number, Passage[]> {
  const list = Array.isArray((brut as any)?.actions) ? (brut as any).actions : Array.isArray(brut) ? brut : [];
  const par = new Map<number, Passage[]>();
  for (const a of list) {
    const k = Number(a?.k);
    if (!ks.has(k) || par.has(k)) continue;
    const ps: Passage[] = [];
    for (const p of Array.isArray(a?.passages) ? a.passages : []) {
      const d = secondes(p?.debut), f = secondes(p?.fin);
      if (d === null || f === null || f <= d || f - d > MAX_PASSAGE) continue;
      const angle = p?.angle === 'direct' ? 'direct' : 'ralenti';
      if (angle === 'direct' && ps.some((x) => x.angle === 'direct')) continue;
      // Deux passages qui se chevauchent sont le même plan : on garde le premier.
      if (ps.some((x) => d < x.fin && f > x.debut)) continue;
      ps.push({ debut: Math.max(0, d - MARGE), fin: f, angle });
    }
    if (!ps.length) continue;
    // Le direct d'abord, puis les ralentis dans l'ordre de la vidéo.
    ps.sort((x, y) => (x.angle === y.angle ? x.debut - y.debut : x.angle === 'direct' ? -1 : 1));
    par.set(k, ps.slice(0, 5));
  }
  // Ordre chronologique : plus longue sous-suite croissante du premier passage, Actions triées par k.
  const ks2 = [...par.keys()].sort((a, b) => a - b);
  const t = ks2.map((k) => par.get(k)![0].debut);
  const len = t.map(() => 1), prev = t.map(() => -1);
  for (let i = 0; i < t.length; i++)
    for (let j = 0; j < i; j++) if (t[j] < t[i] && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; }
  let i = len.indexOf(Math.max(0, ...len));
  const keep = new Set<number>();
  while (i >= 0) { keep.add(ks2[i]); i = prev[i]; }
  return Object.fromEntries([...par].filter(([k]) => keep.has(k)));
}

function consigne(titre: string, cibles: Cible[]) {
  return `Cette vidéo YouTube est le résumé officiel d'un match de rugby : « ${titre} ».
Voici des actions du match, avec la minute de jeu et le score APRÈS l'action :
${cibles.map((c) => `- k=${c.k} : ${c.minute} ${c.quoi}, score ensuite ${c.score}`).join('\n')}

Un résumé ne montre pas toutes les actions. Pour chaque action que la vidéo montre vraiment, donne :
- le passage en DIRECT : du début du mouvement qui amène l'action (quelques secondes avant) jusqu'au moment où l'essai est marqué, où le ballon passe entre les poteaux, ou où le carton est montré ;
- puis chaque RALENTI de cette même action (autre caméra ou autre angle), avec son début et sa fin.
Repère-toi au chrono et au score affichés à l'écran, et aux commentaires. Les temps sont mesurés depuis le début de la vidéo, au format MM:SS (ou H:MM:SS).
Omets une action absente de la vidéo ou dont tu n'es pas sûr. N'invente rien.`;
}

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    actions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          k: { type: 'INTEGER' },
          passages: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { debut: { type: 'STRING' }, fin: { type: 'STRING' }, angle: { type: 'STRING', enum: ['direct', 'ralenti'] } },
              required: ['debut', 'fin', 'angle'],
            },
          },
        },
        required: ['k', 'passages'],
      },
    },
  },
  required: ['actions'],
};

/** Demande à Gemini les passages de chaque Action ; résultat gardé sur l'appareil (un Résumé ne change pas). */
export async function chercherPassages(videoId: string, titre: string, cibles: Cible[]): Promise<PassagesCache> {
  if (!getKey()) throw new Error('no-key');
  const cand = await callGemini({
    contents: [{
      role: 'user',
      parts: [
        { fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}`, mimeType: 'video/*' } },
        { text: consigne(titre, cibles) },
      ],
    }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: SCHEMA,
      // Basse résolution : environ trois fois moins de jetons, le chrono et le score restent lisibles.
      mediaResolution: 'MEDIA_RESOLUTION_LOW',
    },
  });
  const text: string = (cand?.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
  let brut: unknown = null;
  try { brut = JSON.parse(text.match(/[[{][\s\S]*[\]}]/)?.[0] ?? 'null'); } catch { brut = null; }
  const res: PassagesCache = { at: Date.now(), model: getModel(), actions: nettoyer(brut, new Set(cibles.map((c) => c.k))) };
  set(KEYS.passages(videoId), res);
  return res;
}

/** Adresse du lecteur intégré, calé sur un passage. */
export const embedUrl = (videoId: string, p: Passage) =>
  `https://www.youtube.com/embed/${videoId}?start=${Math.floor(p.debut)}${p.fin > p.debut ? `&end=${Math.ceil(p.fin)}` : ''}&autoplay=1&rel=0&playsinline=1&origin=${encodeURIComponent(location.origin)}`;
