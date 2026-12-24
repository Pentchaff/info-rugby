// Génère un jeu de données fictif (fixtures/data) pour développer sans réseau :
//   npx tsx scripts/make-fixtures.ts && DATA_DIR=fixtures/data npm run dev
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import type { Match, MatchAction, Meta, Player, StandingGroup, Team } from '../src/lib/types.ts';

const out = 'fixtures/data';
mkdirSync(out, { recursive: true });
const H = 3600_000, D = 24 * H;
const now = Date.now();
const clubs = ['Toulouse', 'Bordeaux Begles', 'Stade Francais Paris', 'Racing 92', 'La Rochelle', 'Toulon', 'Clermont', 'Castres Olympique'];
const fr: Record<string, string> = { Toulouse: 'Stade Toulousain', 'Bordeaux Begles': 'Union Bordeaux-Bègles', 'Stade Francais Paris': 'Stade Français', 'La Rochelle': 'Stade Rochelais', Toulon: 'RC Toulon', Clermont: 'ASM Clermont' };
const teams: Record<string, Team> = {};
clubs.forEach((c, i) => (teams[String(100 + i)] = { id: String(100 + i), name: fr[c] ?? c, espnName: c, short: c.slice(0, 3).toUpperCase(), logo: null, national: false, competitions: ['top14'] }));
['France', 'New Zealand', 'South Africa', 'Ireland'].forEach((n, i) => (teams[String(200 + i)] = { id: String(200 + i), name: { France: 'France', 'New Zealand': 'Nouvelle-Zélande', 'South Africa': 'Afrique du Sud', Ireland: 'Irlande' }[n]!, espnName: n, short: n.slice(0, 3).toUpperCase(), logo: null, national: true, competitions: ['tests'] }));

const players: Record<string, Player> = {};
const names = ['Antoine Dupont', 'Romain Ntamack', 'Thomas Ramos', 'Matthieu Jalibert', 'Louis Bielle-Biarrey', 'Damian Penaud', 'Gaël Fickou', 'Grégory Alldritt', 'Julien Marchand', 'Cyril Baille', 'Uini Atonio', 'Paul Boudehent', 'Thibaud Flament', 'Emmanuel Meafou', 'Yoram Moefana'];
const matches: Match[] = [];
let mid = 9000;
for (let r = -4; r <= 3; r++) {
  for (let k = 0; k < 4; k++) {
    const h = String(100 + ((k * 2 + r + 8) % 8)), a = String(100 + ((k * 2 + 1 + r + 8) % 8));
    const date = new Date(now + r * 7 * D + (k - 1.5) * 3 * H).toISOString();
    const final = r < 0;
    const m: Match = { id: String(mid++), competition: 'top14', date, status: final ? 'final' : 'scheduled', home: { teamId: h, score: final ? 15 + ((k * 7 + r) % 20) : null }, away: { teamId: a, score: final ? 10 + ((k * 5 - r) % 18 + 18) % 18 : null }, venue: 'Stade Ernest-Wallon, Toulouse', round: `Journée ${r + 6}`, lineups: null, scorers: [], summaryFetchedAt: final ? date : null, resume: null, resumeLastCheck: null, resumeChecks: 0 };
    matches.push(m);
  }
}
matches.push({ id: '9500', competition: 'tests', date: new Date(now + 2 * D).toISOString(), status: 'scheduled', home: { teamId: '200', score: null }, away: { teamId: '201', score: null }, venue: 'Stade de France, Saint-Denis', round: null, lineups: null, scorers: [], summaryFetchedAt: null, resume: null, resumeLastCheck: null, resumeChecks: 0 });
const t9501: Match = { id: '9501', competition: 'tests', date: new Date(now - 5 * D).toISOString(), status: 'final', home: { teamId: '200', score: 31 }, away: { teamId: '202', score: 27 }, venue: 'Stade Vélodrome, Marseille', round: null, lineups: { home: [], away: [] }, scorers: [], summaryFetchedAt: null, resume: { videoId: 'dQw4w9WgXcQ', title: 'France v Afrique du Sud | Résumé', channel: 'France Rugby', publishedAt: new Date(now - 5 * D + 3 * H).toISOString(), embeddable: true }, resumeLastCheck: null, resumeChecks: 1 };
matches.push(t9501);
names.forEach((n, i) => {
  const id = String(5000 + i);
  const club = String(100 + (i % 3));
  const p: Player = { id, name: n, position: null, headshot: null, birthDate: `${1994 + (i % 8)}-0${1 + (i % 9)}-15`, infoFetchedAt: 'x', wikidata: i < 3 ? { qid: 'Q1', checkedAt: 'x', parcours: [{ team: 'Stade Toulousain', start: 2014 + i, end: null, national: false }, { team: 'Colomiers', start: 2012, end: 2014 + i, national: false }, { team: 'équipe de France', start: 2017, end: null, national: true }] } : { qid: null, checkedAt: 'x', parcours: [] }, appearances: [] };
  for (const m of matches.filter((m) => m.status === 'final' && (m.home.teamId === club || m.away.teamId === club))) {
    const tries = (i + Number(m.id)) % 4 === 0 ? 1 : 0;
    p.appearances.push({ matchId: m.id, teamId: club, starter: true, jersey: i + 1, tries, points: tries * 5, stats: { tackles: 5 + (i % 7), metres: 20 + i * 3 } });
  }
  p.appearances.push({ matchId: '9501', teamId: '200', starter: true, jersey: i + 1, tries: i === 4 ? 2 : 0, points: i === 4 ? 10 : i === 2 ? 11 : 0, stats: {} });
  t9501.lineups!.home.push({ playerId: id, jersey: i + 1, starter: true, position: null });
  players[id] = p;
});
// Portrait fictif (ADR 0007) : sans réseau, l'image ne charge pas et le Médaillon reste visible.
players['5004'].portrait = { file: 'Exemple portrait.jpg', author: 'Auteur fictif', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0' };
t9501.scorers = [{ playerId: '5004', teamId: '200', tries: 2, points: 10 }, { playerId: '5002', teamId: '200', tries: 0, points: 11 }];
// Joueurs sud-africains fictifs (pour le Fil du match de 9501).
['Siya Kolisi', 'Handré Pollard', 'Cheslin Kolbe', 'Eben Etzebeth', 'Damian de Allende', 'Kurt-Lee Arendse', 'Malcolm Marx', 'Faf de Klerk'].forEach((n, i) => {
  const id = String(6000 + i);
  players[id] = { id, name: n, position: null, headshot: null, birthDate: null, infoFetchedAt: 'x', wikidata: null, appearances: [{ matchId: '9501', teamId: '202', starter: i < 6, jersey: [6, 10, 14, 4, 12, 11, 16, 21][i], tries: 0, points: 0, stats: {} }] };
  t9501.lineups!.away.push({ playerId: id, jersey: [6, 10, 14, 4, 12, 11, 16, 21][i], starter: i < 6, position: null });
});
// Fil du match fictif de 9501 (31-27) : tous les types de cartes (essai transformé ou non, essai de pénalité,
// pénalité, drop, jaune, rouge, changements groupés).
const pts: Record<string, number> = { try: 5, penaltyTry: 7, conversion: 2, penalty: 3, drop: 3 };
const raw: [number, 1 | 2, 'home' | 'away', MatchAction['type'], string | null, string?][] = [
  [5, 1, 'home', 'try', '5004'], [6, 1, 'home', 'conversion', '5002'], [12, 1, 'home', 'penalty', '5002'],
  [18, 1, 'away', 'try', '6002'], [18, 1, 'away', 'conversion', '6001'], [28, 1, 'home', 'try', '5005'],
  [33, 1, 'away', 'penalty', '6001'], [45, 2, 'away', 'try', '6000'], [46, 2, 'away', 'conversion', '6001'],
  [49, 2, 'away', 'yellow', '6003'], [50, 2, 'home', 'penaltyTry', null], [52, 2, 'home', 'off', '5008'], [52, 2, 'home', 'on', '5013', '5008'],
  [52, 2, 'home', 'off', '5009'], [52, 2, 'home', 'on', '5014', '5009'], [55, 2, 'away', 'try', '6005'], [60, 2, 'away', 'off', '6000'],
  [60, 2, 'away', 'on', '6006', '6000'], [60, 2, 'away', 'off', '6007'], [61, 2, 'home', 'drop', '5003'], [65, 2, 'home', 'red', '5006'],
  [70, 2, 'home', 'penalty', '5002'], [72, 2, 'away', 'try', '6002'], [77, 2, 'home', 'penalty', '5002'],
];
const sc: [number, number] = [0, 0];
const fil: MatchAction[] = raw.map(([minute, period, side, type, playerId, replaces]) => {
  sc[side === 'home' ? 0 : 1] += pts[type] ?? 0;
  return { minute, period, side, type, playerId, ...(replaces ? { replaces } : {}), score: [sc[0], sc[1]] };
});
const standings: Record<string, StandingGroup[]> = { top14: [{ name: null, rows: Object.keys(teams).filter((t) => !teams[t].national).map((t, i) => ({ teamId: t, rank: i + 1, played: 9, won: 9 - i, drawn: 0, lost: i, diff: 80 - i * 20, bonus: 3, points: 40 - i * 4 })) }] };
const meta: Meta = { updatedAt: new Date(now - 12 * 60_000).toISOString(), lastFullAt: new Date(now - 2 * H).toISOString(), season: { start: '2026-08-01', end: '2027-07-31', label: '2026-27' }, leagues: { top14: { espnId: '270559', espnName: 'Top 14', matches: 32 } }, youtubeChannels: {}, errors: ['exemple : avertissement fictif'], lastRun: null };
const w = (f: string, d: unknown) => writeFileSync(`${out}/${f}`, JSON.stringify(d, null, 1));
w('matches.json', matches.sort((a, b) => a.date.localeCompare(b.date)));
w('teams.json', teams);
w('players.json', players);
w('standings.json', standings);
w('meta.json', meta);
w('fil-du-match.json', { '9501': fil });
// Vue du dessus fictive de 9501, au format publié par le moteur (public/vdd/, hors du dépôt) : un essai en deux
// plans et un drop. Deux lignes de joueurs qui avancent, certains sortent du cadre (positions estimées).
const dm = (v: number[]) => v.map((x) => Math.round(x * 10)).map((x, i, t) => (i ? x - t[i - 1] : x));
const planFictif = (n: number, x0: number, start: number) => {
  const im = Array.from({ length: n }, (_, k) => k);
  const course = (x: number, y: number, vx: number, amplitude: number, estime = 0) => ({ from: 0, x: dm(im.map((k) => x + vx * k)), y: dm(im.map((k) => y + amplitude * Math.sin(k / 6 + x))), seen: estime ? [n - estime, estime] : [n] });
  return {
    videoId: 'dQw4w9WgXcQ', start, frames: n,
    camera: im.map((k) => [x0 - 22 + k, 0, x0 + 34 + k, 0, x0 + 24 + k, 70, x0 - 10 + k, 70].map(Math.round)),
    players: (['home', 'away'] as const).flatMap((team, e) => Array.from({ length: 15 }, (_, j) => ({ team, track: e * 15 + j, ...course(x0 + e * 7 + (j % 3) * 2, 4 + j * 4.4, e ? 0.5 : 0.8, 1.5, j > 11 ? 20 : 0) }))),
    ball: [course(x0 + 1, 22, 0.8, 3)],
  };
};
mkdirSync('public/vdd', { recursive: true });
writeFileSync('public/vdd/9501.json.gz', gzipSync(JSON.stringify({
  format: 'vdd-positions', version: 2, match: '9501', fps: 5, pitch: { length: 1000, width: 700, inGoal: 100 },
  colors: { home: ['#1f3f8f', '#ffffff'], away: ['#0b6b3a', '#f2c200'] },
  actions: [[5, 'try', [planFictif(40, 45, 62), planFictif(35, 70, 75)]], [61, 'drop', [planFictif(40, 60, 410)]]]
    .map(([minute, type, sequences]) => ({ action: fil.find((a) => a.minute === minute && a.type === type), sequences, ...(type === 'try' && { stats: { ballStart: 54, ballWidth: 6, bestGain: { metres: 19, seconds: 4.8 }, defenceWidth: 62 } }) })),
})));
// Classement World Rugby fictif (points inventés).
w('rankings.json', { fetchedAt: new Date(now).toISOString(), effective: '2026-12-01', entries: ['South Africa', 'Ireland', 'New Zealand', 'France', 'England', 'Argentina', 'Australia', 'Scotland', 'Italy', 'Fiji', 'Wales', 'Georgia'].map((name, i) => ({ pos: i + 1, prevPos: i + 1, pts: 92 - i * 2.5, prevPts: 92 - i * 2.5, name, abbr: null })) });
console.log('fixtures écrites dans', out);
