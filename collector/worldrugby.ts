// Classement mondial World Rugby (rugby à XV masculin), API publique sans clé utilisée par world.rugby.
import { fetchJson } from './http.ts';
import type { WorldRanking } from '../src/lib/types.ts';

// Adresses du même service World Rugby (même format) : on prend la première qui répond.
const URLS = [
  'https://api.wr-rims-prod.pulselive.com/rugby/v3/rankings/mru?language=en',
  'https://api.wr-rrc.worldrugby.org/rugby/v1/rankings/mru?language=en',
  'https://cmsapi.pulselive.com/rugby/rankings/mru?language=en&client=pulse',
];

/** Message lisible, avec la cause réseau (DNS, TLS, refus…) que fetch cache dans « cause ». */
const why = (e: unknown) => {
  const c = (e as any)?.cause;
  return `${e instanceof Error ? e.message : String(e)}${c ? ` (${c.code ?? c.message ?? c})` : ''}`;
};

export async function fetchWorldRanking(): Promise<Omit<WorldRanking, 'fetchedAt'>> {
  const errs: string[] = [];
  for (const url of URLS) {
    try {
      return parse(await fetchJson<any>(url, { headers: { Accept: 'application/json', Origin: 'https://www.world.rugby', Referer: 'https://www.world.rugby/' } }));
    } catch (e) {
      errs.push(`${new URL(url).host} : ${why(e)}`);
    }
  }
  throw new Error(errs.join(' ; '));
}

function parse(j: any): Omit<WorldRanking, 'fetchedAt'> {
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
