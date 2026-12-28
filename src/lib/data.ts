// Chargement des données au moment du build (pages pré-générées).
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { porteursParNumero } from './feuille';
import type { CompetitionConfig, Match, MatchAction, Meta, Player, StandingGroup, Team, WorldRanking } from './types';

const ROOT = process.cwd();
const DATA = resolve(ROOT, process.env.DATA_DIR ?? 'data');

function read<T>(dir: string, file: string, fallback: T): T {
  const p = join(dir, file);
  if (!existsSync(p)) return fallback;
  return JSON.parse(readFileSync(p, 'utf8')) as T;
}

export const competitions: CompetitionConfig[] = read(join(ROOT, 'config'), 'competitions.json', { competitions: [] as CompetitionConfig[] }).competitions.filter((c) => c.enabled !== false);
export const corrections: Record<string, string> = read(join(ROOT, 'config'), 'corrections-diffusion.json', { corrections: {} as Record<string, string> }).corrections;

// ESPN renvoie parfois des doublons fantômes restés « programmés » après leur date : on les masque.
const STALE = Date.now() - 48 * 3600_000;
const SEASON_START = (read<Meta | null>(DATA, 'meta.json', null))?.season?.start || '0000';
export const matches: Match[] = read<Match[]>(DATA, 'matches.json', []).filter(
  (m) => competitions.some((c) => c.slug === m.competition) && m.date >= SEASON_START && !((m.status === 'scheduled' || m.status === 'live') && new Date(m.date).getTime() < STALE),
);
export const teams: Record<string, Team> = read(DATA, 'teams.json', {});
// Logos forcés à la main : config/teams.json, champ « logo » (clé = nom ESPN en minuscules sans accents).
export const teamConfig: Record<string, { fr: string; logo?: string }> = read(join(ROOT, 'config'), 'teams.json', { teams: {} as Record<string, { fr: string; logo?: string }> }).teams;
export const keyOf = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
for (const t of Object.values(teams)) {
  const override = teamConfig[keyOf(t.espnName)]?.logo;
  if (override) t.logo = override;
  else if (!t.national && t.logo && /\/countries\//.test(t.logo)) t.logo = null; // drapeau à la place d'un logo de club
}
// Couleurs des Médaillons : config/couleurs.json (clé = nom ESPN normalisé).
const colorConfig: Record<string, [string, string]> = read(join(ROOT, 'config'), 'couleurs.json', { couleurs: {} as Record<string, [string, string]> }).couleurs;
for (const t of Object.values(teams)) {
  const c = colorConfig[keyOf(t.espnName)];
  if (c) t.colors = c;
}
export const players: Record<string, Player> = read(DATA, 'players.json', {});
export const standings: Record<string, StandingGroup[]> = read(DATA, 'standings.json', {});
/** Fil du match par identifiant de Match (SPEC §11.1) ; absent si ESPN n'a pas de chronologie fiable. */
export const fils: Record<string, MatchAction[]> = read(DATA, 'fil-du-match.json', {});
// ---------- Doublons d'équipes ESPN ----------
// ESPN utilise parfois un second identifiant pour un même club (ex. « Perpignan » 25920 et 289360).
// On fusionne les équipes de même nom affiché et de même compétition, en gardant celle du classement.
{
  const inStandings = new Set(Object.values(standings).flatMap((gs) => gs.flatMap((g) => g.rows.map((r) => r.teamId))));
  const groups = new Map<string, Team[]>();
  for (const t of Object.values(teams)) {
    const k = `${t.national ? 'n' : 'c'}:${keyOf(t.name)}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const canon = new Map<string, string>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const keep = g.find((t) => inStandings.has(t.id)) ?? g.find((t) => t.logo) ?? g[0];
    for (const t of g) {
      if (t.id === keep.id || !t.competitions.some((c) => keep.competitions.includes(c))) continue;
      canon.set(t.id, keep.id);
      keep.logo ??= t.logo;
      delete teams[t.id];
    }
  }
  const fix = (id: string) => canon.get(id) ?? id;
  if (canon.size) {
    for (const m of matches) {
      m.home.teamId = fix(m.home.teamId);
      m.away.teamId = fix(m.away.teamId);
      for (const sc of m.scorers) sc.teamId = fix(sc.teamId);
    }
    for (const p of Object.values(players)) for (const a of p.appearances) a.teamId = fix(a.teamId);
  }
}

// ---------- Classements découpés ----------
// Certaines compétitions ont plusieurs classements qu'ESPN renvoie mélangés (Nations Championship :
// hémisphères Nord et Sud). On les redécoupe d'après config/competitions.json (champ « groups »).
for (const c of competitions) {
  if (!c.groups?.length || !standings[c.slug]?.length) continue;
  const all = standings[c.slug].flatMap((g) => g.rows);
  const nameOf = (id: string) => keyOf(teams[id]?.espnName ?? '');
  const split = c.groups.map((g) => {
    const keys = new Set(g.teams.map(keyOf));
    const rows = all
      .filter((r) => keys.has(nameOf(r.teamId)))
      .sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || (b.diff ?? 0) - (a.diff ?? 0) || a.rank - b.rank)
      .map((r, i) => ({ ...r, rank: i + 1 }));
    return { name: g.name, rows };
  });
  const placed = new Set(split.flatMap((g) => g.rows.map((r) => r.teamId)));
  const rest = all.filter((r) => !placed.has(r.teamId));
  if (rest.length) split.push({ name: 'Autres équipes', rows: rest });
  standings[c.slug] = split.filter((g) => g.rows.length);
}

// ---------- Classement mondial World Rugby ----------

// Noms français des sélections absentes de config/teams.json (clé : nom World Rugby normalisé).
export const NATIONS_FR: Record<string, string> = {
  germany: 'Allemagne', belgium: 'Belgique', netherlands: 'Pays-Bas', switzerland: 'Suisse', poland: 'Pologne',
  czechia: 'Tchéquie', 'czech republic': 'Tchéquie', russia: 'Russie', ukraine: 'Ukraine', lithuania: 'Lituanie',
  sweden: 'Suède', malta: 'Malte', croatia: 'Croatie', moldova: 'Moldavie', latvia: 'Lettonie', luxembourg: 'Luxembourg',
  hungary: 'Hongrie', israel: 'Israël', austria: 'Autriche', denmark: 'Danemark', norway: 'Norvège', finland: 'Finlande',
  serbia: 'Serbie', slovenia: 'Slovénie', bulgaria: 'Bulgarie', 'bosnia herzegovina': 'Bosnie-Herzégovine',
  'hong kong china': 'Hong Kong', 'hong kong': 'Hong Kong', korea: 'Corée du Sud', 'south korea': 'Corée du Sud',
  kenya: 'Kenya', zimbabwe: 'Zimbabwe', uganda: 'Ouganda', tunisia: 'Tunisie', morocco: 'Maroc', senegal: 'Sénégal',
  'cote d ivoire': "Côte d'Ivoire", 'ivory coast': "Côte d'Ivoire", madagascar: 'Madagascar', zambia: 'Zambie',
  brazil: 'Brésil', paraguay: 'Paraguay', colombia: 'Colombie', mexico: 'Mexique', 'cook islands': 'Îles Cook',
  'papua new guinea': 'Papouasie-Nouvelle-Guinée', 'sri lanka': 'Sri Lanka', philippines: 'Philippines', malaysia: 'Malaisie',
  singapore: 'Singapour', 'chinese taipei': 'Taïwan', china: 'Chine', kazakhstan: 'Kazakhstan', uzbekistan: 'Ouzbékistan',
  'united arab emirates': 'Émirats arabes unis', 'trinidad tobago': 'Trinité-et-Tobago', jamaica: 'Jamaïque',
  'american samoa': 'Samoa américaines', niue: 'Niue', tahiti: 'Tahiti', 'new caledonia': 'Nouvelle-Calédonie',
  'cayman islands': 'Îles Caïmans', algeria: 'Algérie', barbados: 'Barbade', bermuda: 'Bermudes', thailand: 'Thaïlande',
  botswana: 'Botswana', guyana: 'Guyana', nigeria: 'Nigeria', venezuela: 'Venezuela', peru: 'Pérou', andorra: 'Andorre',
  ghana: 'Ghana', 'st vincent and the grenadines': 'Saint-Vincent-et-les-Grenadines', turkey: 'Turquie', india: 'Inde',
  'burkina faso': 'Burkina Faso', guam: 'Guam', lesotho: 'Lesotho', iran: 'Iran', 'costa rica': 'Costa Rica',
  'st lucia': 'Sainte-Lucie', bahamas: 'Bahamas', qatar: 'Qatar', eswatini: 'Eswatini', rwanda: 'Rwanda', mauritius: 'Maurice',
  pakistan: 'Pakistan', nepal: 'Népal', laos: 'Laos', cameroon: 'Cameroun', 'niue island': 'Niue', burundi: 'Burundi',
  'solomon islands': 'Îles Salomon', indonesia: 'Indonésie', monaco: 'Monaco', greece: 'Grèce', vanuatu: 'Vanuatu',
};

const rankingRaw = read<WorldRanking | null>(DATA, 'rankings.json', null);
const nationByKey = new Map(Object.values(teams).filter((t) => t.national).map((t) => [keyOf(t.espnName), t]));
/** Classement mondial, chaque ligne reliée à l'équipe de l'app quand elle existe. */
export const worldRanking = rankingRaw && rankingRaw.entries.length
  ? {
      ...rankingRaw,
      entries: rankingRaw.entries.map((e) => {
        const k = keyOf(e.name);
        const t = nationByKey.get(k) ?? (k === 'usa' ? nationByKey.get('united states') : k === 'united states' ? nationByKey.get('usa') : undefined);
        return { ...e, teamId: t?.id ?? null, nameFr: t?.name ?? teamConfig[k]?.fr ?? NATIONS_FR[k] ?? e.name };
      }),
    }
  : null;
export const worldRankOf = new Map((worldRanking?.entries ?? []).filter((e) => e.teamId).map((e) => [e.teamId!, e]));

export const meta: Meta = read<Meta>(DATA, 'meta.json', {
  updatedAt: null,
  lastFullAt: null,
  season: { start: '', end: '', label: '' },
  leagues: {},
  youtubeChannels: {},
  errors: [],
  lastRun: null,
});

/** Identifiant de ligue ESPN d'une compétition (configuré, ou découvert par la collecte). */
export const espnLeague = (slug: string) => competitionBySlug.get(slug)?.espnId || meta.leagues[slug]?.espnId || '';

/** Attributs du Score en direct (ADR 0004) pour un match à venir ou en cours ; rien sinon. */
export const liveAttrs = (m: Match) =>
  (m.status === 'scheduled' || m.status === 'live') && espnLeague(m.competition)
    ? { 'data-live-id': m.id, 'data-live-league': espnLeague(m.competition), 'data-live-date': m.date, 'data-live-status': m.status }
    : {};

export const matchById = new Map(matches.map((m) => [m.id, m]));
export const competitionBySlug = new Map(competitions.map((c) => [c.slug, c]));
/** Qui a porté chaque numéro cette saison, équipe par équipe (Feuille de match, SPEC §11.2). */
export const porteurs = porteursParNumero(players, (id) => matchById.has(id));

// ---------- URL ----------

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = (path: string) => `${BASE}/${path.replace(/^\//, '')}`;
export const matchUrl = (id: string) => url(`match/${id}/`);
export const teamUrl = (id: string) => url(`equipe/${id}/`);
export const playerUrl = (id: string) => url(`joueur/${id}/`);

// ---------- Dates (heure de Paris) ----------

const TZ = 'Europe/Paris';
const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, ...opts });
const fTime = fmt({ hour: '2-digit', minute: '2-digit' });
const fDay = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const fDayShort = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const fKey = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' });

export const timeParis = (iso: string) => fTime.format(new Date(iso)).replace(':', 'h');
export const dayParis = (iso: string) => cap(fDay.format(new Date(iso)));
export const dayShortParis = (iso: string) => fDayShort.format(new Date(iso));
/** Clé AAAA-MM-JJ du jour à Paris. */
export const dayKey = (iso: string) => {
  const [d, m, y] = fKey.format(new Date(iso)).split('/');
  return `${y}-${m}-${d}`;
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Diffuseurs ----------

export type DiffusionSource = 'correction' | 'regle';

export function diffusion(m: Match): { name: string; source: DiffusionSource } {
  const c = corrections[m.id];
  if (c) return { name: c, source: 'correction' };
  return { name: competitionBySlug.get(m.competition)?.diffusion ?? '—', source: 'regle' };
}

// ---------- Équipes / joueurs ----------

// Commons limite le débit des vignettes hors de ses tailles standard : on arrondit à la taille au-dessus.
const TAILLES_COMMONS = [120, 250, 330, 500, 960];
/** Vignette du Portrait servie par Wikimedia Commons (ADR 0007), ou null. */
export const portraitUrl = (p: Player | undefined, width = 120): string | null =>
  p?.portrait ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p.portrait.file)}?width=${TAILLES_COMMONS.find((w) => w >= width) ?? 960}` : null;
/** Page du fichier sur Commons (attribution). */
export const portraitPage = (p: Player): string | null =>
  p.portrait ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.portrait.file.replace(/ /g, '_'))}` : null;

export const team = (id: string): Team =>
  teams[id] ?? { id, name: 'À déterminer', espnName: '', short: '?', logo: null, national: false, competitions: [] };

export function age(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

/** Dernière équipe de club et dernière sélection d'un joueur, d'après ses matchs. */
export function playerTeams(p: Player) {
  let club: Team | null = null;
  let nation: Team | null = null;
  for (const a of p.appearances) {
    const t = teams[a.teamId];
    if (!t) continue;
    if (t.national) nation = t;
    else club = t;
  }
  return { club, nation };
}

export const STAT_LABELS: Record<string, string> = {
  tackles: 'Plaquages',
  missedTackles: 'Plaquages manqués',
  metres: 'Mètres parcourus',
  carries: 'Courses',
  cleanBreaks: 'Franchissements',
  defendersBeaten: 'Défenseurs battus',
  offloads: 'Passes après contact',
  turnoversWon: 'Ballons grattés',
};

export const STAT_LABELS_JA: Record<string, string> = {
  tackles: 'タックル',
  missedTackles: 'タックルミス',
  metres: 'ゲインメートル',
  carries: 'ボールキャリー',
  cleanBreaks: 'ラインブレイク',
  defendersBeaten: 'ディフェンダー突破',
  offloads: 'オフロードパス',
  turnoversWon: 'ターンオーバー獲得',
};

export function seasonStats(p: Player) {
  const s = { matches: 0, starts: 0, tries: 0, points: 0, advanced: {} as Record<string, number> };
  const apps = p.appearances.filter((a) => matchById.has(a.matchId));
  for (const a of apps) {
    s.matches++;
    if (a.starter) s.starts++;
    s.tries += a.tries;
    s.points += a.points;
    for (const [k, v] of Object.entries(a.stats)) s.advanced[k] = (s.advanced[k] ?? 0) + v;
  }
  // Stats avancées fournies seulement pour certains matchs (ex. internationaux) : masquées si partielles.
  const withAdv = apps.filter((a) => Object.keys(a.stats).length > 0).length;
  if (withAdv < apps.length / 2) s.advanced = {};
  return s;
}

const POSITIONS_FR: [RegExp, string][] = [
  [/prop|pilier/i, 'Pilier'],
  [/hooker|talon/i, 'Talonneur'],
  [/lock|second row|2e ligne/i, '2e ligne'],
  [/flanker|back row|blindside|openside|flank/i, '3e ligne aile'],
  [/number 8|no\.? ?8|eighth/i, '3e ligne centre'],
  [/scrum|half ?back|demi de m/i, 'Demi de mêlée'],
  [/fly|out ?half|stand|first five|ouverture/i, "Demi d'ouverture"],
  [/centre|center/i, 'Centre'],
  [/wing|ailier/i, 'Ailier'],
  [/full ?back|arri/i, 'Arrière'],
  [/forward|avant/i, 'Avant'],
  [/back|trois-quart/i, 'Trois-quarts'],
  [/replacement|substitute|bench/i, 'Remplaçant'],
];
const JERSEY_FR: Record<number, string> = {
  1: 'Pilier', 2: 'Talonneur', 3: 'Pilier', 4: '2e ligne', 5: '2e ligne', 6: '3e ligne aile', 7: '3e ligne aile',
  8: '3e ligne centre', 9: 'Demi de mêlée', 10: "Demi d'ouverture", 11: 'Ailier', 12: 'Centre', 13: 'Centre', 14: 'Ailier', 15: 'Arrière',
};

export function positionFr(position: string | null, jersey?: number | null): string | null {
  if (position) {
    for (const [re, fr] of POSITIONS_FR) if (re.test(position) && fr !== 'Remplaçant') return fr;
  }
  if (jersey && JERSEY_FR[jersey]) return JERSEY_FR[jersey];
  return position;
}

/** Poste d'un joueur : poste ESPN, sinon numéro le plus fréquent comme titulaire. */
export function playerPosition(p: Player): string | null {
  const fromName = p.position ? positionFr(p.position) : null;
  if (fromName && fromName !== p.position) return fromName;
  const counts = new Map<number, number>();
  for (const a of p.appearances) if (a.starter && a.jersey && a.jersey <= 15) counts.set(a.jersey, (counts.get(a.jersey) ?? 0) + 1);
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return best ? JERSEY_FR[best[0]] : fromName;
}

// ---------- Parcours ----------

/** Raccourcit les libellés Wikidata : « équipe d'Angleterre de rugby à XV » → « Angleterre ». */
export function cleanTeamLabel(label: string): { name: string; national: boolean } {
  let n = label.trim();
  const national = /^(équipe|selection|sélection)\b/i.test(n) || /lions britanniques|british (and|&) irish lions|barbarians/i.test(n);
  const u = n.match(/(?:moins de|under|U)[\s-]?(\d{2})(?:\s*ans)?/i);
  n = n
    .replace(/\s+(?:des\s+)?(?:moins de|under|U)[\s-]?\d{2}(?:\s*ans)?/i, '')
    .replace(/\s+de rugby à (xv|7|sept|xiii)\b.*$/i, '')
    .replace(/\s+rugby union team$/i, '')
    .replace(/^équipe\s+(de\s+|d['’]\s*|du\s+|des\s+)/i, '')
    .trim();
  if (u) n += ` U${u[1]}`;
  return { name: n.charAt(0).toUpperCase() + n.slice(1), national };
}
