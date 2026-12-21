// Parcours des joueurs via Wikidata (clubs et sélections avec dates).
import { fetchJson } from './http.ts';
import type { ParcoursEntry } from '../src/lib/types.ts';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const RUGBY_UNION_PLAYER = 'Q14089670';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
export const normName = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

interface Candidate {
  qid: string;
  parcours: ParcoursEntry[];
}

/**
 * Cherche des joueurs de rugby à XV par nom exact (fr ou en).
 * Retourne, pour chaque nom normalisé, les candidats trouvés.
 */
export async function lookupParcours(names: string[]): Promise<Map<string, Candidate[]>> {
  const values = names.flatMap((n) => [`"${esc(n)}"@fr`, `"${esc(n)}"@en`]).join(' ');
  const query = `
SELECT ?item ?name ?teamLabel ?start ?end ?national WHERE {
  VALUES ?name { ${values} }
  ?item rdfs:label ?name ; wdt:P106 wd:${RUGBY_UNION_PLAYER} .
  OPTIONAL {
    ?item p:P54 ?st . ?st ps:P54 ?team .
    OPTIONAL { ?st pq:P580 ?start . }
    OPTIONAL { ?st pq:P582 ?end . }
    BIND(EXISTS { ?team wdt:P31/wdt:P279* wd:Q1194951 } AS ?national)
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
}`;
  const j = await fetchJson(`${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/sparql-results+json' },
  });
  const byName = new Map<string, Map<string, Candidate>>();
  for (const b of j?.results?.bindings ?? []) {
    const name = normName(b.name.value);
    const qid = String(b.item.value).split('/').pop()!;
    const m = byName.get(name) ?? new Map<string, Candidate>();
    const c = m.get(qid) ?? { qid, parcours: [] };
    if (b.teamLabel?.value && !/^Q\d+$/.test(b.teamLabel.value)) {
      const year = (v?: { value: string }) => (v ? parseInt(v.value.slice(0, 4), 10) || null : null);
      const entry: ParcoursEntry = {
        team: b.teamLabel.value,
        start: year(b.start),
        end: year(b.end),
        national: b.national?.value === 'true',
      };
      if (!c.parcours.some((p) => p.team === entry.team && p.start === entry.start)) c.parcours.push(entry);
    }
    m.set(qid, c);
    byName.set(name, m);
  }
  const out = new Map<string, Candidate[]>();
  for (const [k, m] of byName) {
    out.set(
      k,
      [...m.values()].map((c) => ({
        ...c,
        parcours: c.parcours.sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999)),
      })),
    );
  }
  return out;
}

/**
 * Recherche de repli, tolérante aux accents : ESPN écrit « Francois Cros », Wikidata « François Cros ».
 * Recherche plein texte Wikidata (qui ignore les accents) limitée aux joueurs de rugby à XV, puis on ne garde
 * que les fiches dont un libellé, accents retirés, est exactement le nom cherché. Un nom par appel.
 */
export async function searchParcours(name: string): Promise<Candidate[]> {
  const query = `
SELECT ?item ?label ?teamLabel ?start ?end ?national WHERE {
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "www.wikidata.org" ; wikibase:api "Search" ;
      mwapi:srsearch "${esc(name)} haswbstatement:P106=${RUGBY_UNION_PLAYER}" ; mwapi:srlimit "5" .
    ?item wikibase:apiOutputItem mwapi:title .
  }
  ?item rdfs:label ?label . FILTER(LANG(?label) IN ("fr", "en"))
  OPTIONAL {
    ?item p:P54 ?st . ?st ps:P54 ?team .
    OPTIONAL { ?st pq:P580 ?start . }
    OPTIONAL { ?st pq:P582 ?end . }
    BIND(EXISTS { ?team wdt:P31/wdt:P279* wd:Q1194951 } AS ?national)
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
}`;
  const j = await fetchJson(`${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`, { headers: { Accept: 'application/sparql-results+json' } });
  const want = normName(name);
  const byQid = new Map<string, Candidate & { ok: boolean }>();
  for (const b of j?.results?.bindings ?? []) {
    const qid = String(b.item.value).split('/').pop()!;
    const c = byQid.get(qid) ?? { qid, parcours: [], ok: false };
    if (normName(b.label?.value ?? '') === want) c.ok = true;
    if (b.teamLabel?.value && !/^Q\d+$/.test(b.teamLabel.value)) {
      const year = (v?: { value: string }) => (v ? parseInt(v.value.slice(0, 4), 10) || null : null);
      const entry: ParcoursEntry = { team: b.teamLabel.value, start: year(b.start), end: year(b.end), national: b.national?.value === 'true' };
      if (!c.parcours.some((p) => p.team === entry.team && p.start === entry.start)) c.parcours.push(entry);
    }
    byQid.set(qid, c);
  }
  return [...byQid.values()]
    .filter((c) => c.ok)
    .map(({ ok: _ok, ...c }) => ({ ...c, parcours: c.parcours.sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999)) }));
}

/** Choisit le bon homonyme : celui dont un club ressemble à un club connu du joueur. */
export function chooseCandidate(cands: Candidate[], knownTeams: string[]): Candidate | null {
  if (cands.length === 0) return null;
  if (cands.length === 1) return cands[0];
  const known = knownTeams.map(normName);
  const score = (c: Candidate) =>
    c.parcours.filter((p) => {
      const t = normName(p.team);
      return known.some((k) => k && (t.includes(k) || k.includes(t) || k.split(' ').some((w) => w.length > 3 && t.includes(w))));
    }).length;
  const ranked = [...cands].sort((a, b) => score(b) - score(a) || (b.parcours.at(-1)?.start ?? 0) - (a.parcours.at(-1)?.start ?? 0));
  return score(ranked[0]) > 0 ? ranked[0] : null;
}

/** Logo (Wikimedia Commons) d'un club de rugby à XV, cherché par libellé exact. */
export async function lookupClubLogo(names: string[]): Promise<string | null> {
  // Les libellés Wikidata sont sensibles à la casse (« Aviron bayonnais ») : on essaie plusieurs variantes.
  const variants = names.flatMap((n) => {
    const lower = n.toLowerCase();
    const cap = lower.charAt(0).toUpperCase() + lower.slice(1);
    const title = lower.replace(/(^|[\s-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase());
    return [n, cap, title];
  });
  const values = [...new Set(variants)].flatMap((n) => [`"${esc(n)}"@fr`, `"${esc(n)}"@en`]).join(' ');
  const query = `SELECT ?item ?logo WHERE { VALUES ?name { ${values} } ?item rdfs:label ?name ; wdt:P154 ?logo . ?item wdt:P641 wd:Q5849 . } LIMIT 5`;
  const j = await fetchJson(`${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`, { headers: { Accept: 'application/sparql-results+json' } });
  const v: string | undefined = j?.results?.bindings?.[0]?.logo?.value;
  return v ? `${v.replace(/^http:/, 'https:')}?width=128` : null;
}

// ---------- Portraits (ADR 0007) ----------

const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';

/** Image principale (P18) de fiches Wikidata : qid → nom de fichier Commons. */
export async function lookupImages(qids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!qids.length) return out;
  const query = `SELECT ?item ?img WHERE { VALUES ?item { ${qids.map((q) => `wd:${q}`).join(' ')} } ?item wdt:P18 ?img . }`;
  const j = await fetchJson(`${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`, { headers: { Accept: 'application/sparql-results+json' } });
  for (const b of j?.results?.bindings ?? []) {
    const qid = String(b.item.value).split('/').pop()!;
    const file = decodeURIComponent(String(b.img.value).split('/Special:FilePath/').pop() ?? '').replace(/_/g, ' ');
    if (file && !out.has(qid)) out.set(qid, file);
  }
  return out;
}

const stripHtml = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();

/** Licence libre ? On écarte tout ce qui n'est pas une licence ouverte connue (usage loyal, droits réservés…). */
export const isFreeLicense = (name: string) => /^(cc[ -]?(by|0|zero)|cc-by|public domain|pd|gfdl|attribution)/i.test(name.trim()) && !/\bnc\b|\bnd\b|non-?commercial|no ?deriv|fair use|non-?free/i.test(name);

/** Auteur et licence de fichiers Commons (50 au plus par appel). Seuls les fichiers sous licence libre sont rendus. */
export async function lookupFileCredits(files: string[]): Promise<Map<string, { author: string; license: string; licenseUrl: string | null }>> {
  const out = new Map<string, { author: string; license: string; licenseUrl: string | null }>();
  for (let i = 0; i < files.length; i += 50) {
    const batch = files.slice(i, i + 50);
    const u = `${COMMONS_API}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl&titles=${encodeURIComponent(batch.map((f) => `File:${f}`).join('|'))}`;
    const j = await fetchJson(u);
    // Commons normalise les titres (espaces, majuscule initiale) : on retrouve le nom demandé.
    const asked = new Map<string, string>();
    for (const f of batch) asked.set(`File:${f}`, f);
    for (const n of j?.query?.normalized ?? []) if (asked.has(n.from)) asked.set(n.to, asked.get(n.from)!);
    for (const p of j?.query?.pages ?? []) {
      const md = p?.imageinfo?.[0]?.extmetadata ?? {};
      const license = stripHtml(String(md.LicenseShortName?.value ?? ''));
      const file = asked.get(p.title) ?? String(p.title).replace(/^File:/, '');
      if (!license || !isFreeLicense(license)) continue;
      out.set(file, { author: stripHtml(String(md.Artist?.value ?? '')) || 'Auteur inconnu', license, licenseUrl: md.LicenseUrl?.value ?? null });
    }
  }
  return out;
}
