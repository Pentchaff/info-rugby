// Classement mondial World Rugby (rugby à XV masculin), API publique sans clé utilisée par world.rugby.
import { fetchJson } from './http.ts';
import type { WorldRanking } from '../src/lib/types.ts';

const URL = 'https://api.wr-rrc.worldrugby.org/rugby/v1/rankings/mru';

export async function fetchWorldRanking(): Promise<Omit<WorldRanking, 'fetchedAt'>> {
  const j = await fetchJson<any>(URL);
  const entries = (Array.isArray(j?.entries) ? j.entries : [])
    .map((e: any) => ({
      pos: Number(e?.pos),
      prevPos: Number.isFinite(Number(e?.previousPos)) ? Number(e.previousPos) : null,
      pts: Math.round(Number(e?.pts) * 100) / 100,
      prevPts: Number.isFinite(Number(e?.previousPts)) ? Math.round(Number(e.previousPts) * 100) / 100 : null,
      name: String(e?.team?.name ?? ''),
      abbr: e?.team?.abbreviation ? String(e.team.abbreviation) : null,
    }))
    .filter((e: { pos: number; name: string; pts: number }) => e.pos > 0 && e.name && Number.isFinite(e.pts))
    .sort((a: { pos: number }, b: { pos: number }) => a.pos - b.pos);
  if (entries.length < 10) throw new Error(`classement World Rugby incomplet (${entries.length} équipes)`);
  const millis = Number(j?.effective?.millis);
  return { effective: Number.isFinite(millis) && millis > 0 ? new Date(millis).toISOString().slice(0, 10) : (j?.effective?.label ?? null), entries };
}
