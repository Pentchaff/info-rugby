// Adaptateur ESPN (API publique non officielle, sans clé) — voir ADR 0002.
// Toutes les fonctions sont défensives : la structure des réponses n'est pas documentée.
import { fetchJson, pool } from './http.ts';
import type { ActionType, CompetitionConfig, LineupEntry, MatchStatus, StandingGroup, StandingRow } from '../src/lib/types.ts';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/rugby';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/rugby';
const CORE = 'https://sports.core.api.espn.com/v2/sports/rugby';

export interface RawTeam {
  id: string;
  name: string;
  short: string;
  logo: string | null;
}

export interface RawEvent {
  id: string;
  date: string;
  status: MatchStatus;
  home: { team: RawTeam; score: number | null };
  away: { team: RawTeam; score: number | null };
  venue: string | null;
  round: string | null;
}

export interface RawRosterEntry {
  playerId: string;
  name: string;
  position: string | null;
  headshot: string | null;
  jersey: number | null;
  starter: boolean;
  stats: Record<string, number>;
}

export interface RawSummary {
  rosters: { teamId: string; homeAway: 'home' | 'away' | null; entries: RawRosterEntry[] }[];
  /** Remplaçants entrés en jeu (null si la chronologie est absente). */
  subbedOn: Set<string> | null;
  /** Entrées, sorties et cartons, dans l'ordre, avec la minute (null si la chronologie est absente). */
  timeline: { kind: 'on' | 'off' | 'yellow' | 'red'; playerId: string; minute: number }[] | null;
  scoring: { playerId: string; teamId: string; kind: 'try' | 'conversion' | 'penalty' | 'drop' }[];
  /** Chronologie complète, dans l'ordre (vide si ESPN n'en donne pas) : base du Fil du match. */
  actions: RawAction[];
}

/** Une ligne de la chronologie ESPN (`header.competitions[0].details`). */
export interface RawAction {
  type: ActionType;
  teamId: string;
  playerId: string | null;
  clock: number; // secondes depuis le coup d'envoi
  minute: number;
  added?: number;
  period: number;
  /** Score après l'Action, tel qu'ESPN le donne (null s'il manque). */
  score: [number, number] | null;
}

/** Type d'Action d'après le libellé ESPN (« try », « conversion », « penalty goal », « substitute on »…). */
export function actionType(text: string): ActionType | null {
  const t = text.toLowerCase();
  if (/penalty try/.test(t)) return 'penaltyTry';
  if (/miss/.test(t)) return /conversion/.test(t) ? 'missedConversion' : null;
  if (/\btry\b|essai/.test(t)) return 'try';
  if (/conversion|transformation/.test(t)) return 'conversion';
  if (/penalty goal|penalty kick|pénalité/.test(t)) return 'penalty';
  if (/drop/.test(t)) return 'drop';
  if (/yellow/.test(t)) return 'yellow';
  if (/red card/.test(t)) return 'red';
  if (/substitute on/.test(t)) return 'on';
  if (/player substituted|substitute off/.test(t)) return 'off';
  return null;
}

/** « 7' » → 7 ; « 40'+2' » → 40 et 2 ; sinon minute entamée d'après l'horloge. */
export function parseMinute(display: unknown, clockSec: number | null): { minute: number; added?: number } | null {
  const m = String(display ?? '').match(/(\d+)\s*'?\s*(?:\+\s*(\d+))?/);
  if (m) return m[2] ? { minute: +m[1], added: +m[2] } : { minute: +m[1] };
  if (clockSec === null) return null;
  return { minute: Math.floor(clockSec / 60) + 1 };
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

function parseTeam(t: any): RawTeam {
  return {
    id: String(t?.id ?? ''),
    name: t?.displayName ?? t?.name ?? t?.shortDisplayName ?? '?',
    short: t?.abbreviation ?? t?.shortDisplayName ?? t?.displayName ?? '?',
    logo: t?.logo ?? t?.logos?.[0]?.href ?? null,
  };
}

function parseStatus(s: any): MatchStatus {
  const type = s?.type ?? {};
  const name = String(type.name ?? '').toUpperCase();
  if (name.includes('POSTPONED') || name.includes('DELAYED') || name.includes('SUSPENDED')) return 'postponed';
  if (name.includes('CANCEL') || name.includes('ABANDON')) return 'canceled';
  if (type.completed || type.state === 'post') return 'final';
  if (type.state === 'in') return 'live';
  return 'scheduled';
}

export function parseEvent(ev: any): RawEvent | null {
  const comp = ev?.competitions?.[0];
  const cs: any[] = comp?.competitors ?? [];
  if (cs.length < 2) return null;
  const home = cs.find((c) => c.homeAway === 'home') ?? cs[0];
  const away = cs.find((c) => c.homeAway === 'away') ?? cs[1];
  const status = parseStatus(comp?.status ?? ev?.status);
  const scoreOf = (c: any) => (status === 'scheduled' || status === 'postponed' || status === 'canceled' ? null : num(c?.score?.value ?? c?.score));
  const venue = comp?.venue?.fullName
    ? [comp.venue.fullName, comp.venue.address?.city].filter(Boolean).join(', ')
    : null;
  const round = ev?.week?.number ? `Journée ${ev.week.number}` : (comp?.notes?.[0]?.headline ?? null);
  return {
    id: String(ev.id),
    date: comp?.date ?? ev.date,
    status,
    home: { team: parseTeam(home.team), score: scoreOf(home) },
    away: { team: parseTeam(away.team), score: scoreOf(away) },
    venue,
    round,
  };
}

export const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');

/** Matchs d'une ligue pour un jour donné (ESPN n'accepte pas les plages de dates). */
export async function fetchDay(leagueId: string, day: string): Promise<{ events: RawEvent[]; leagueName: string | null }> {
  const j = await fetchJson(`${SITE}/${leagueId}/scoreboard?dates=${day}`);
  const events = ((j?.events ?? []) as any[]).map(parseEvent).filter((e): e is RawEvent => !!e);
  return { events, leagueName: (j?.leagues?.[0]?.name as string) ?? null };
}

/** Scoreboard par défaut : matchs de la semaine en cours + calendrier (jours avec matchs). */
export async function fetchDefault(leagueId: string): Promise<{ events: RawEvent[]; leagueName: string | null; calendar: string[] }> {
  const j = await fetchJson(`${SITE}/${leagueId}/scoreboard`);
  const events = ((j?.events ?? []) as any[]).map(parseEvent).filter((e): e is RawEvent => !!e);
  const cal: unknown[] = j?.leagues?.[0]?.calendar ?? [];
  const calendar = cal
    .map((c: any) => (typeof c === 'string' ? c : c?.startDate ?? c?.value ?? null))
    .filter((c): c is string => typeof c === 'string')
    .map((c) => c.slice(0, 10).replace(/-/g, ''));
  return { events, leagueName: (j?.leagues?.[0]?.name as string) ?? null, calendar };
}

/** Liste des ligues ESPN (id + nom), pour la découverte automatique. */
export async function fetchLeagueCatalog(): Promise<{ id: string; name: string }[]> {
  const j = await fetchJson(`${CORE}/leagues?limit=1000`);
  const refs: string[] = (j?.items ?? []).map((i: any) => String(i.$ref).replace(/^http:/, 'https:'));
  const leagues = await pool(refs, 8, async (r) => {
    try {
      const l = await fetchJson(r);
      const siteId = [l.slug, l.midsizeName, l.id].map(String).find((x) => /^\d+$/.test(x)) ?? String(l.id);
      return { id: siteId, name: String(l.name ?? l.displayName ?? '') };
    } catch {
      return null;
    }
  });
  return leagues.filter((l): l is { id: string; name: string } => !!l);
}

export function pickLeague(cfg: CompetitionConfig, catalog: { id: string; name: string }[]) {
  const norm = (s: string) => s.toLowerCase();
  return catalog.filter((l) => {
    const n = norm(l.name);
    return cfg.match.some((m) => n.includes(m)) && !cfg.exclude.some((x) => n.includes(x));
  });
}

// ---------- Feuilles de match ----------

const STAT_KEYS: Record<string, RegExp> = {
  tries: /^(tries|try|triesscored|totaltries)$/,
  points: /^(points|totalpoints|pointsscored)$/,
  conversions: /^(conversion(goal)?s?|conversionsmade)$/,
  penalties: /^(penalt(y|ies)goals?|penaltygoalsmade|penaltiesmade)$/,
  drops: /^(drop(goal)?s?(made)?)$/,
  tackles: /^(tackles(made)?|totaltackles)$/,
  missedTackles: /^(missedtackles|tacklesmissed)$/,
  metres: /^(metres|meters|metresrun|metersrun|runningmetres|metresgained|metersgained|carrymetres)$/,
  carries: /^(carries|runs|ballcarries)$/,
  cleanBreaks: /^(cleanbreaks?|linebreaks?)$/,
  defendersBeaten: /^(defendersbeaten)$/,
  offloads: /^(offloads?)$/,
  turnoversWon: /^(turnoverswon|turnoverwon|jackals?)$/,
};

export function normalizeStats(raw: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = k.toLowerCase().replace(/[^a-z]/g, '');
    for (const [name, re] of Object.entries(STAT_KEYS)) {
      if (re.test(key) && out[name] === undefined) out[name] = v;
    }
  }
  return out;
}

function statsFromArray(arr: any[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of arr ?? []) {
    const v = num(s?.value ?? s?.displayValue);
    if (v === null) continue;
    for (const k of [s?.name, s?.abbreviation, s?.shortDisplayName, s?.displayName]) if (k) out[String(k)] = v;
  }
  return out;
}

export async function fetchSummary(leagueId: string, eventId: string): Promise<RawSummary> {
  return parseSummary(await fetchJson(`${SITE}/${leagueId}/summary?event=${eventId}`));
}

export function parseSummary(j: any): RawSummary {
  const rosters: RawSummary['rosters'] = [];

  // Format 1 : rosters[].roster[] (type football)
  for (const r of j?.rosters ?? []) {
    const teamId = String(r?.team?.id ?? '');
    const entries: RawRosterEntry[] = [];
    for (const p of r?.roster ?? []) {
      const a = p?.athlete ?? {};
      if (!a.id) continue;
      entries.push({
        playerId: String(a.id),
        name: a.displayName ?? a.fullName ?? '?',
        position: [p?.position?.displayName, p?.position?.name, a?.position?.displayName].find((x) => x && !/replacement|substitute/i.test(x)) ?? null,
        headshot: a?.headshot?.href ?? null,
        jersey: num(p?.jersey ?? a?.jersey),
        // ESPN ne renseigne pas « starter » en rugby : les n° 1 à 15 sont titulaires.
        starter: !!p?.starter || (num(p?.jersey) ?? 99) <= 15,
        stats: normalizeStats(statsFromArray(p?.stats)),
      });
    }
    if (entries.length) rosters.push({ teamId, homeAway: r?.homeAway ?? null, entries });
  }

  // Format 2 : boxscore.players[].statistics[].athletes[] (type US)
  if (rosters.length === 0) {
    for (const t of j?.boxscore?.players ?? []) {
      const teamId = String(t?.team?.id ?? '');
      const byId = new Map<string, RawRosterEntry>();
      for (const group of t?.statistics ?? []) {
        const names: string[] = group?.names ?? group?.keys ?? group?.labels ?? [];
        for (const ath of group?.athletes ?? []) {
          const a = ath?.athlete ?? {};
          if (!a.id) continue;
          const e = byId.get(String(a.id)) ?? {
            playerId: String(a.id),
            name: a.displayName ?? '?',
            position: a?.position?.name ?? null,
            headshot: a?.headshot?.href ?? null,
            jersey: num(a?.jersey),
            starter: !!ath?.starter,
            stats: {},
          };
          const raw: Record<string, number> = {};
          (ath?.stats ?? []).forEach((v: unknown, i: number) => {
            const n = num(v);
            if (n !== null && names[i]) raw[names[i]] = n;
          });
          Object.assign(e.stats, normalizeStats(raw));
          byId.set(e.playerId, e);
        }
      }
      if (byId.size) rosters.push({ teamId, homeAway: null, entries: [...byId.values()] });
    }
  }

  // Actions de score (si disponibles)
  const scoring: RawSummary['scoring'] = [];
  const details: any[] = j?.header?.competitions?.[0]?.details ?? [];
  const plays: any[] = [...details, ...(j?.scoringPlays ?? []), ...(j?.keyEvents ?? [])];
  const seen = new Set<string>();
  const subbedOn = details.length ? new Set<string>() : null;
  for (const d of details) {
    if (/substitute on/i.test(String(d?.type?.text ?? ''))) {
      const id = d?.participants?.[0]?.athlete?.id;
      if (id) subbedOn!.add(String(id));
    }
  }
  const timeline: NonNullable<RawSummary['timeline']> = [];
  for (const d of details) {
    const text = String(d?.type?.text ?? '').toLowerCase();
    const id = d?.participants?.[0]?.athlete?.id;
    const sec = num(d?.clock?.value);
    if (!id || sec === null) continue;
    const kind = /substitute on/.test(text) ? 'on' : /player substituted/.test(text) ? 'off' : /yellow/.test(text) ? 'yellow' : /red card/.test(text) ? 'red' : null;
    if (kind) timeline.push({ kind, playerId: String(id), minute: Math.round(sec / 60) });
  }
  let seq = 0;
  for (const p of plays) {
    seq++;
    const text = String(p?.type?.text ?? p?.type?.name ?? '').toLowerCase();
    let kind: RawSummary['scoring'][number]['kind'] | null = null;
    if (/penalty try/.test(text)) kind = null;
    else if (/\btry\b|essai/.test(text)) kind = 'try';
    else if (/conversion|transformation/.test(text)) kind = 'conversion';
    else if (/penalty goal|penalty kick|pénalité/.test(text)) kind = 'penalty';
    else if (/drop/.test(text)) kind = 'drop';
    const ath = p?.participants?.[0]?.athlete ?? p?.athletesInvolved?.[0];
    if (!kind || !ath?.id) continue;
    const key = String(p.id ?? `${text}-${ath.id}-${p?.clock?.value ?? seq}-${p?.period?.number ?? ''}`);
    if (seen.has(key)) continue;
    seen.add(key);
    scoring.push({ playerId: String(ath.id), teamId: String(p?.team?.id ?? ''), kind });
  }
  const actions: RawAction[] = [];
  details.forEach((d, i) => {
    const type = actionType(String(d?.type?.text ?? ''));
    const clock = num(d?.clock?.value);
    const min = parseMinute(d?.clock?.displayValue, clock);
    if (!type || !min) return;
    const h = num(d?.homeScore), a = num(d?.awayScore);
    actions.push({
      type,
      teamId: String(d?.team?.id ?? ''),
      playerId: d?.participants?.[0]?.athlete?.id ? String(d.participants[0].athlete.id) : null,
      clock: clock ?? i,
      ...min,
      period: num(d?.period?.number) ?? (min.minute > 40 ? 2 : 1),
      score: h !== null && a !== null ? [h, a] : null,
    });
  });
  return { rosters, scoring, subbedOn, timeline: details.length ? timeline : null, actions };
}

// ---------- Classements ----------

function pick(stats: Record<string, number>, ...names: string[]): number | null {
  for (const n of names) {
    const k = Object.keys(stats).find((s) => s.toLowerCase() === n.toLowerCase());
    if (k !== undefined) return stats[k];
  }
  return null;
}

/**
 * Classement de la saison en cours. ESPN renvoie par défaut une vieille saison :
 * on essaie l'année de fin de saison (2027 pour 2026-27), puis l'année de début.
 */
export async function fetchStandings(leagueId: string, seasonYears: number[]): Promise<{ groups: StandingGroup[]; teams: RawTeam[] }> {
  for (const y of seasonYears) {
    try {
      const r = await fetchStandingsFor(`${STANDINGS}/${leagueId}/standings?season=${y}`);
      if (r.groups.some((g) => g.rows.some((row) => (row.played ?? 0) > 0))) return r;
    } catch {
      /* saison suivante */
    }
  }
  return { groups: [], teams: [] };
}

async function fetchStandingsFor(u: string): Promise<{ groups: StandingGroup[]; teams: RawTeam[] }> {
  const j = await fetchJson(u);
  const blocks: { name: string | null; entries: any[] }[] = [];
  if (j?.children?.length) {
    for (const c of j.children) blocks.push({ name: c?.name ?? c?.abbreviation ?? null, entries: c?.standings?.entries ?? [] });
  } else if (j?.standings?.entries) {
    blocks.push({ name: null, entries: j.standings.entries });
  }
  const teams: RawTeam[] = [];
  const groups: StandingGroup[] = blocks.map((b) => {
    const rows: StandingRow[] = b.entries.map((e: any, i: number) => {
      const st = statsFromArray(e?.stats);
      const team = parseTeam(e?.team);
      teams.push(team);
      const won = pick(st, 'gamesWon', 'wins', 'W');
      const lost = pick(st, 'gamesLost', 'losses', 'L');
      return {
        teamId: team.id,
        rank: pick(st, 'rank', 'position') ?? i + 1,
        played: pick(st, 'gamesPlayed', 'GP', 'P', 'played'),
        won,
        drawn: pick(st, 'gamesDrawn', 'ties', 'draws', 'D', 'T'),
        lost,
        diff: pick(st, 'pointDifferential', 'pointsDifference', 'differential', 'PD', 'DIFF'),
        bonus: pick(st, 'bonusPoints', 'bonusPointsTotal', 'BP'),
        points: pick(st, 'points', 'PTS', 'leaguePoints'),
      };
    });
    rows.sort((a, b) => a.rank - b.rank);
    return { name: b.name, rows };
  });
  return { groups: groups.filter((g) => g.rows.length), teams };
}

// ---------- Infos joueur ----------

export async function fetchAthlete(leagueId: string | null, athleteId: string) {
  const urls = [
    ...(leagueId ? [`${CORE}/leagues/${leagueId}/athletes/${athleteId}`] : []),
    `${CORE}/athletes/${athleteId}`,
  ];
  for (const u of urls) {
    try {
      const a = await fetchJson(u);
      return {
        name: (a?.displayName ?? a?.fullName ?? null) as string | null,
        birthDate: (a?.dateOfBirth ?? null) as string | null,
        position: (a?.position?.displayName ?? a?.position?.name ?? null) as string | null,
        headshot: (a?.headshot?.href ?? null) as string | null,
      };
    } catch {
      /* essai suivant */
    }
  }
  return null;
}
