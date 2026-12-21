// Langues du site : français (par défaut, à la racine) et japonais (sous /ja/).
//
// Principe : le français reste la langue source, écrite dans le code ; le japonais est posé à côté,
// au même endroit, avec t('Texte français', '日本語のテキスト'). La version japonaise affiche les
// heures du Japon, les noms japonais des sélections et des postes ; les clubs gardent leur nom.
import { NATIONS_FR, competitionBySlug, keyOf, teamConfig, team as teamFr, url as rawUrl } from './data';
import type { Team } from './types';

export type Lang = 'fr' | 'ja';
export const LANGS: Lang[] = ['fr', 'ja'];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Langue d'une page d'après son adresse : /info-rugby/ja/… est en japonais. */
export const langOf = (u: URL): Lang => (u.pathname === `${BASE}/ja` || u.pathname.startsWith(`${BASE}/ja/`) ? 'ja' : 'fr');

/** Adresse de la même page dans l'autre langue (sélecteur de langue de l'en-tête). */
export function switchPath(u: URL, to: Lang): string {
  const rest = u.pathname.startsWith(`${BASE}/`) ? u.pathname.slice(BASE.length + 1) : u.pathname.replace(/^\//, '');
  const bare = rest.replace(/^ja(\/|$)/, '');
  return `${BASE}/${to === 'ja' ? 'ja/' : ''}${bare}`;
}

// ---------- Sélections ----------

/** Noms japonais des sélections (clé : nom anglais normalisé, comme pour les noms français). */
export const NATIONS_JA: Record<string, string> = {
  japan: '日本', france: 'フランス', england: 'イングランド', scotland: 'スコットランド', ireland: 'アイルランド',
  wales: 'ウェールズ', italy: 'イタリア', 'south africa': '南アフリカ', 'new zealand': 'ニュージーランド',
  australia: 'オーストラリア', argentina: 'アルゼンチン', fiji: 'フィジー', samoa: 'サモア', tonga: 'トンガ',
  georgia: 'ジョージア', romania: 'ルーマニア', portugal: 'ポルトガル', uruguay: 'ウルグアイ', spain: 'スペイン',
  canada: 'カナダ', usa: 'アメリカ', 'united states': 'アメリカ', 'united states of america': 'アメリカ',
  namibia: 'ナミビア', chile: 'チリ', brazil: 'ブラジル', belgium: 'ベルギー', 'hong kong': '香港',
  'hong kong china': '香港', zimbabwe: 'ジンバブエ', poland: 'ポーランド', czechia: 'チェコ', 'czech republic': 'チェコ',
  switzerland: 'スイス', tunisia: 'チュニジア', paraguay: 'パラグアイ', pakistan: 'パキスタン', uzbekistan: 'ウズベキスタン',
  germany: 'ドイツ', netherlands: 'オランダ', russia: 'ロシア', ukraine: 'ウクライナ', lithuania: 'リトアニア',
  sweden: 'スウェーデン', malta: 'マルタ', croatia: 'クロアチア', moldova: 'モルドバ', latvia: 'ラトビア',
  luxembourg: 'ルクセンブルク', hungary: 'ハンガリー', israel: 'イスラエル', austria: 'オーストリア', denmark: 'デンマーク',
  norway: 'ノルウェー', finland: 'フィンランド', serbia: 'セルビア', slovenia: 'スロベニア', bulgaria: 'ブルガリア',
  korea: '韓国', 'south korea': '韓国', kenya: 'ケニア', uganda: 'ウガンダ', morocco: 'モロッコ', senegal: 'セネガル',
  'cote d ivoire': 'コートジボワール', 'ivory coast': 'コートジボワール', madagascar: 'マダガスカル', zambia: 'ザンビア',
  colombia: 'コロンビア', mexico: 'メキシコ', 'cook islands': 'クック諸島', 'papua new guinea': 'パプアニューギニア',
  'sri lanka': 'スリランカ', philippines: 'フィリピン', malaysia: 'マレーシア', singapore: 'シンガポール',
  'chinese taipei': 'チャイニーズタイペイ', china: '中国', kazakhstan: 'カザフスタン', 'united arab emirates': 'アラブ首長国連邦',
  jamaica: 'ジャマイカ', 'trinidad tobago': 'トリニダード・トバゴ', 'american samoa': '米領サモア', tahiti: 'タヒチ',
  'new caledonia': 'ニューカレドニア', algeria: 'アルジェリア', thailand: 'タイ', nigeria: 'ナイジェリア', venezuela: 'ベネズエラ',
  peru: 'ペルー', andorra: 'アンドラ', ghana: 'ガーナ', turkey: 'トルコ', india: 'インド', iran: 'イラン', 'costa rica': 'コスタリカ',
  qatar: 'カタール', rwanda: 'ルワンダ', mauritius: 'モーリシャス', nepal: 'ネパール', laos: 'ラオス', cameroon: 'カメルーン',
  indonesia: 'インドネシア', monaco: 'モナコ', greece: 'ギリシャ', vanuatu: 'バヌアツ', botswana: 'ボツワナ', guyana: 'ガイアナ',
  'british irish lions': 'ブリティッシュ＆アイリッシュ・ライオンズ', barbarians: 'バーバリアンズ',
};

/** Nom français d'une sélection (normalisé) → nom japonais, pour les libellés Wikidata du Parcours. */
const JA_BY_FR = new Map<string, string>();
for (const [en, fr] of Object.entries(NATIONS_FR)) if (NATIONS_JA[en]) JA_BY_FR.set(keyOf(fr), NATIONS_JA[en]);
for (const [en, c] of Object.entries(teamConfig)) if (NATIONS_JA[en] && c.fr) JA_BY_FR.set(keyOf(c.fr), NATIONS_JA[en]);
JA_BY_FR.set(keyOf('Lions britanniques et irlandais'), NATIONS_JA['british irish lions']);
JA_BY_FR.set(keyOf('Māori de Nouvelle-Zélande'), 'マオリ・オールブラックス');

// ---------- Compétitions, classements, postes ----------

const COMPETITIONS_JA: Record<string, string> = {
  top14: 'トップ14',
  prod2: 'プロD2',
  'champions-cup': 'チャンピオンズカップ',
  'challenge-cup': 'チャレンジカップ',
  'six-nations': 'シックス・ネーションズ',
  'nations-championship': 'ネーションズ・チャンピオンシップ',
  tests: 'テストマッチ',
  'rugby-championship': 'ザ・ラグビーチャンピオンシップ',
  'coupe-du-monde': 'ラグビーワールドカップ',
};

/** Postes : libellé français (positionFr) → libellé japonais. */
const POSITIONS_JA: Record<string, string> = {
  Pilier: 'プロップ', Talonneur: 'フッカー', '2e ligne': 'ロック', '3e ligne aile': 'フランカー',
  '3e ligne centre': 'ナンバーエイト', 'Demi de mêlée': 'スクラムハーフ', "Demi d'ouverture": 'スタンドオフ',
  Centre: 'センター', Ailier: 'ウイング', Arrière: 'フルバック', Avant: 'フォワード', 'Trois-quarts': 'バックス',
  Remplaçant: 'リザーブ',
};

/** Nom d'un classement (poule, hémisphère…) tel qu'affiché. */
function groupLabel(name: string | null | undefined, lang: Lang): string {
  const n = name ?? '';
  if (lang === 'fr') return n.replace(/^Pool/, 'Poule');
  const pool = n.match(/^(?:Pool|Poule)\s*(.+)$/i);
  if (pool) return `プール${pool[1]}`;
  if (/nord|northern/i.test(n)) return '北半球';
  if (/sud|southern/i.test(n)) return '南半球';
  if (/autres équipes/i.test(n)) return 'その他のチーム';
  return n;
}

// ---------- Dates ----------

const TZ: Record<Lang, string> = { fr: 'Europe/Paris', ja: 'Asia/Tokyo' };
const LOCALE: Record<Lang, string> = { fr: 'fr-FR', ja: 'ja-JP' };

function dateFormats(lang: Lang) {
  const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE[lang], { timeZone: TZ[lang], ...opts });
  const fTime = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
  const fDay = lang === 'ja' ? fmt({ month: 'long', day: 'numeric', weekday: 'short' }) : fmt({ weekday: 'long', day: 'numeric', month: 'long' });
  const fDayShort = lang === 'ja' ? fmt({ month: 'numeric', day: 'numeric', weekday: 'short' }) : fmt({ weekday: 'short', day: 'numeric', month: 'short' });
  const fKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ[lang], year: 'numeric', month: '2-digit', day: '2-digit' });
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return {
    /** Heure du coup d'envoi : « 21h05 » à Paris, « 5:05 » au Japon. */
    time: (iso: string) => (lang === 'fr' ? fTime.format(new Date(iso)).replace(':', 'h') : fTime.format(new Date(iso))),
    /** « Samedi 8 novembre » ; « 11月8日(土) ». */
    day: (iso: string) => {
      const s = fDay.format(new Date(iso));
      return lang === 'fr' ? cap(s) : s.replace(/\((.)\)$/, '($1)');
    },
    /** « sam. 8 nov. » ; « 11/8(土) ». */
    dayShort: (iso: string) => fDayShort.format(new Date(iso)),
    /** Clé AAAA-MM-JJ du jour, dans le fuseau de la langue. */
    dayKey: (iso: string) => fKey.format(new Date(iso)),
    /** Date et heure courtes (état des données). */
    dateTime: (iso: string | null) => (iso ? new Date(iso).toLocaleString(LOCALE[lang], { timeZone: TZ[lang], dateStyle: 'short', timeStyle: 'short' }) : '—'),
    /** Date longue d'un jour AAAA-MM-JJ. */
    longDate: (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ[lang] }),
    format: fmt,
  };
}

// ---------- Outils de la page ----------

export function i18n(lang: Lang) {
  const ja = lang === 'ja';
  const t = (fr: string, jp: string) => (ja ? jp : fr);
  const url = (path: string) => rawUrl(ja ? `ja/${path.replace(/^\//, '')}` : path);
  const teams = new Map<string, Team>();
  const localTeam = (x: Team): Team => {
    if (!ja) return x;
    const jaName = NATIONS_JA[keyOf(x.espnName)] ?? (x.espnName === '' ? '未定' : null);
    return jaName ? { ...x, name: jaName } : x;
  };
  const d = dateFormats(lang);
  return {
    lang,
    ja,
    t,
    locale: LOCALE[lang],
    tz: TZ[lang],
    url,
    matchUrl: (id: string) => url(`match/${id}/`),
    teamUrl: (id: string) => url(`equipe/${id}/`),
    playerUrl: (id: string) => url(`joueur/${id}/`),
    /** Équipe avec son nom dans la langue de la page (sélections seulement en japonais). */
    team: (id: string): Team => {
      if (!teams.has(id)) teams.set(id, localTeam(teamFr(id)));
      return teams.get(id)!;
    },
    localTeam,
    /** Nom d'équipe venu du Parcours (Wikidata, en français) : traduit s'il s'agit d'une sélection connue. */
    parcoursTeam: (name: string) => {
      if (!ja) return name;
      const m = name.match(/^(.*?)(\s+U\d{2})?$/)!;
      const jp = JA_BY_FR.get(keyOf(m[1]));
      return jp ? `${jp}${m[2] ?? ''}` : name;
    },
    /** Nom d'une sélection du classement mondial (nom anglais World Rugby, nom français déjà calculé). */
    nation: (english: string, fr: string) => (ja ? NATIONS_JA[keyOf(english)] ?? english : fr),
    comp: (slug: string) => (ja ? COMPETITIONS_JA[slug] : null) ?? competitionBySlug.get(slug)?.name ?? slug,
    group: (name: string | null | undefined) => groupLabel(name, lang),
    pos: (fr: string | null) => (fr && ja ? POSITIONS_JA[fr] ?? fr : fr),
    /** Place : « 1er », « 3e » ; « 1位 », « 3位 ». */
    ord: (n: number) => (ja ? `${n}位` : n === 1 ? '1er' : `${n}e`),
    /** Nombre avec décimales, à la française (virgule) ou à la japonaise (point). */
    num: (n: number, decimals: number) => n.toLocaleString(LOCALE[lang], { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    ...d,
  };
}

export type I18n = ReturnType<typeof i18n>;

const cache = new Map<Lang, I18n>();
/** Outils de langue de la page en cours : const L = useI18n(Astro). */
export function useI18n(astro: { url: URL }): I18n {
  const lang = langOf(astro.url);
  if (!cache.has(lang)) cache.set(lang, i18n(lang));
  return cache.get(lang)!;
}
