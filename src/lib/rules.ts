// Règles de classement par compétition (explications affichées et barème du simulateur).

export interface Rules {
  /** Présentation du format, affichée en tête des explications (facultatif). */
  intro?: string;
  points: string[]; // barème
  bonus: string[];
  places: { range: string; label: string; tone?: 'up' | 'mid' | 'down' }[];
  tiebreak: string;
  /** Écart maximal pour le bonus défensif (simulateur, texte). */
  defensiveGap: number;
  offensive: string;
  /** Essais à marquer pour le bonus offensif (illustration). */
  offensiveTries: number;
  /** Vrai si ce sont des essais d'écart avec l'adversaire et qu'il faut gagner (Top 14). */
  offensiveWinMargin?: boolean;
}

const STANDARD_BONUS = (gap: number, offensive: string) => [
  `Bonus offensif : +1 point pour l'équipe qui marque ${offensive}, qu'elle gagne ou perde.`,
  `Bonus défensif : +1 point pour l'équipe qui perd de ${gap} points ou moins.`,
];
const WDL = ['Victoire : 4 points', 'Match nul : 2 points', 'Défaite : 0 point'];

export const RULES: Record<string, Rules> = {
  top14: {
    points: WDL,
    offensive: '3 essais de plus que l’adversaire',
    offensiveTries: 3,
    offensiveWinMargin: true,
    defensiveGap: 5,
    bonus: [
      "Bonus offensif : +1 point pour une équipe qui gagne en marquant au moins 3 essais de plus que l'adversaire.",
      'Bonus défensif : +1 point pour une équipe qui perd de 5 points ou moins.',
    ],
    places: [
      { range: '1er – 2e', label: 'Qualifiés directement pour les demi-finales', tone: 'up' },
      { range: '3e – 6e', label: 'Barrages (le 3e reçoit le 6e, le 4e reçoit le 5e)', tone: 'up' },
      { range: '7e – 12e', label: 'Maintien assuré', tone: 'mid' },
      { range: '13e', label: "Match d'accession contre le finaliste de Pro D2", tone: 'down' },
      { range: '14e', label: 'Relégué en Pro D2', tone: 'down' },
    ],
    tiebreak: "En cas d'égalité : points terrain dans les confrontations directes, puis différence de points, puis nombre d'essais…",
  },
  'champions-cup': {
    points: WDL,
    offensive: 'au moins 4 essais',
    offensiveTries: 4,
    defensiveGap: 7,
    bonus: STANDARD_BONUS(7, 'au moins 4 essais'),
    places: [
      { range: '1er – 4e de poule', label: 'Qualifiés pour les huitièmes de finale (les mieux classés reçoivent)', tone: 'up' },
      { range: '5e de poule', label: 'Repêché en huitièmes de finale de la Challenge Cup', tone: 'mid' },
      { range: '6e de poule', label: 'Éliminé', tone: 'down' },
    ],
    tiebreak: "En cas d'égalité dans une poule : confrontation directe si elle a eu lieu, puis différence de points, puis nombre d'essais.",
  },
  'challenge-cup': {
    points: WDL,
    offensive: 'au moins 4 essais',
    offensiveTries: 4,
    defensiveGap: 7,
    bonus: STANDARD_BONUS(7, 'au moins 4 essais'),
    places: [
      { range: '1er – 4e de poule', label: 'Qualifiés pour les huitièmes de finale', tone: 'up' },
      { range: '5e – 6e de poule', label: 'Éliminés', tone: 'down' },
    ],
    tiebreak: "En cas d'égalité dans une poule : confrontation directe, puis différence de points, puis nombre d'essais.",
  },
  'six-nations': {
    points: WDL,
    offensive: 'au moins 4 essais',
    offensiveTries: 4,
    defensiveGap: 7,
    bonus: [...STANDARD_BONUS(7, 'au moins 4 essais'), "Grand Chelem (5 victoires sur 5) : +3 points, pour que le vainqueur du Grand Chelem soit toujours premier."],
    places: [
      { range: '1er', label: 'Vainqueur du Tournoi', tone: 'up' },
      { range: '6e', label: "Cuillère de bois", tone: 'down' },
    ],
    tiebreak: "En cas d'égalité : différence de points, puis nombre d'essais. Sinon, titre partagé.",
  },
  'nations-championship': {
    points: WDL,
    offensive: 'au moins 4 essais',
    offensiveTries: 4,
    defensiveGap: 7,
    bonus: STANDARD_BONUS(7, 'au moins 4 essais'),
    intro:
      "Deux classements séparés : hémisphère Nord (les six équipes du Tournoi des Six Nations) et hémisphère Sud (Afrique du Sud, Nouvelle-Zélande, Australie, Argentine, Fidji, Japon). Chaque équipe n'affronte que des équipes de l'autre hémisphère, puis les phases finales opposent les équipes classées au même rang dans chaque hémisphère.",
    places: [
      { range: '1er', label: "Grande finale contre le 1er de l'autre hémisphère", tone: 'up' },
      { range: '2e – 6e', label: "Match de classement contre l'équipe classée au même rang dans l'autre hémisphère (2e contre 2e, 3e contre 3e…)" },
    ],
    tiebreak: "En cas d'égalité dans un hémisphère : différence de points, puis nombre d'essais.",
  },
  'rugby-championship': {
    points: WDL,
    offensive: 'au moins 4 essais',
    offensiveTries: 4,
    defensiveGap: 7,
    bonus: STANDARD_BONUS(7, 'au moins 4 essais'),
    places: [{ range: '1er', label: 'Vainqueur du Rugby Championship', tone: 'up' }],
    tiebreak: "En cas d'égalité : nombre de victoires, puis différence de points, puis nombre d'essais.",
  },
  'coupe-du-monde': {
    points: WDL,
    offensive: 'au moins 4 essais',
    offensiveTries: 4,
    defensiveGap: 7,
    bonus: STANDARD_BONUS(7, 'au moins 4 essais'),
    places: [
      { range: '1er – 2e de poule', label: 'Qualifiés pour les quarts de finale', tone: 'up' },
      { range: 'Autres', label: 'Éliminés', tone: 'down' },
    ],
    tiebreak: "En cas d'égalité : confrontation directe, puis différence de points, puis nombre d'essais.",
  },
};

// ---------- Version japonaise des explications ----------

const STANDARD_BONUS_JA = (gap: number, offensive: string) => [
  `トライボーナス：${offensive}を挙げたチームに勝敗に関係なく+1点。`,
  `惜敗ボーナス：${gap}点差以内で負けたチームに+1点。`,
];
const WDL_JA = ['勝利：4点', '引き分け：2点', '敗戦：0点'];
const FOUR = '4トライ以上';

/** Mêmes règles que RULES, textes en japonais (les nombres et les couleurs restent ceux de RULES). */
export const RULES_JA: Record<string, Rules> = {
  top14: {
    ...RULES.top14,
    points: WDL_JA,
    offensive: '相手より3トライ多く',
    bonus: [
      'トライボーナス：相手より3トライ以上多く挙げて勝利したチームに+1点。',
      '惜敗ボーナス：5点差以内で負けたチームに+1点。',
    ],
    places: [
      { range: '1位 – 2位', label: '準決勝へストレートイン', tone: 'up' },
      { range: '3位 – 6位', label: 'プレーオフ（3位対6位、4位対5位をホームで開催）', tone: 'up' },
      { range: '7位 – 12位', label: '残留確定', tone: 'mid' },
      { range: '13位', label: 'プロD2の決勝進出チームとの入替戦', tone: 'down' },
      { range: '14位', label: 'プロD2へ降格', tone: 'down' },
    ],
    tiebreak: '勝点が並んだ場合：当該チーム同士の対戦成績、得失点差、トライ数…の順。',
  },
  'champions-cup': {
    ...RULES['champions-cup'],
    points: WDL_JA,
    offensive: FOUR,
    bonus: STANDARD_BONUS_JA(7, FOUR),
    places: [
      { range: 'プール1位 – 4位', label: 'ラウンド16へ進出（上位チームがホーム）', tone: 'up' },
      { range: 'プール5位', label: 'チャレンジカップのラウンド16へ', tone: 'mid' },
      { range: 'プール6位', label: '敗退', tone: 'down' },
    ],
    tiebreak: 'プール内で勝点が並んだ場合：直接対決（行われていれば）、得失点差、トライ数の順。',
  },
  'challenge-cup': {
    ...RULES['challenge-cup'],
    points: WDL_JA,
    offensive: FOUR,
    bonus: STANDARD_BONUS_JA(7, FOUR),
    places: [
      { range: 'プール1位 – 4位', label: 'ラウンド16へ進出', tone: 'up' },
      { range: 'プール5位 – 6位', label: '敗退', tone: 'down' },
    ],
    tiebreak: 'プール内で勝点が並んだ場合：直接対決、得失点差、トライ数の順。',
  },
  'six-nations': {
    ...RULES['six-nations'],
    points: WDL_JA,
    offensive: FOUR,
    bonus: [...STANDARD_BONUS_JA(7, FOUR), 'グランドスラム（5戦全勝）：+3点。グランドスラム達成チームが必ず1位になるようにするため。'],
    places: [
      { range: '1位', label: '優勝', tone: 'up' },
      { range: '6位', label: '最下位（「木のスプーン」）', tone: 'down' },
    ],
    tiebreak: '勝点が並んだ場合：得失点差、トライ数の順。それでも並べば同時優勝。',
  },
  'nations-championship': {
    ...RULES['nations-championship'],
    points: WDL_JA,
    offensive: FOUR,
    bonus: STANDARD_BONUS_JA(7, FOUR),
    intro:
      '北半球（シックス・ネーションズの6チーム）と南半球（南アフリカ、ニュージーランド、オーストラリア、アルゼンチン、フィジー、日本）で別々の順位表。各チームはもう一方の半球のチームとだけ対戦し、最後に両半球の同じ順位のチーム同士が順位決定戦を行います。',
    places: [
      { range: '1位', label: 'もう一方の半球の1位と決勝', tone: 'up' },
      { range: '2位 – 6位', label: 'もう一方の半球の同じ順位のチームと順位決定戦（2位対2位、3位対3位…）' },
    ],
    tiebreak: '同じ半球内で勝点が並んだ場合：得失点差、トライ数の順。',
  },
  'rugby-championship': {
    ...RULES['rugby-championship'],
    points: WDL_JA,
    offensive: FOUR,
    bonus: STANDARD_BONUS_JA(7, FOUR),
    places: [{ range: '1位', label: 'ザ・ラグビーチャンピオンシップ優勝', tone: 'up' }],
    tiebreak: '勝点が並んだ場合：勝利数、得失点差、トライ数の順。',
  },
  'coupe-du-monde': {
    ...RULES['coupe-du-monde'],
    points: WDL_JA,
    offensive: FOUR,
    bonus: STANDARD_BONUS_JA(7, FOUR),
    places: [
      { range: 'プール1位 – 2位', label: '準々決勝へ進出', tone: 'up' },
      { range: 'その他', label: '敗退', tone: 'down' },
    ],
    tiebreak: '勝点が並んだ場合：直接対決、得失点差、トライ数の順。',
  },
};

/** Règles dans la langue de la page. */
export const rulesFor = (slug: string, lang: 'fr' | 'ja'): Rules | undefined => (lang === 'ja' ? RULES_JA[slug] ?? RULES[slug] : RULES[slug]);

/** Ton (couleur) de la place `rank` sur `total` pour la compétition, d'après ses règles. */
export function placeTone(slug: string, rank: number, total: number): 'up' | 'mid' | 'down' | null {
  if (slug === 'top14') return rank <= 6 ? 'up' : rank >= 13 ? 'down' : null;
  if (slug === 'champions-cup') return rank <= 4 ? 'up' : rank === 5 ? 'mid' : 'down';
  if (slug === 'challenge-cup') return rank <= 4 ? 'up' : 'down';
  if (slug === 'coupe-du-monde') return rank <= 2 ? 'up' : null;
  if (slug === 'six-nations' || slug === 'rugby-championship' || slug === 'nations-championship') return rank === 1 ? 'up' : null;
  void total;
  return null;
}
