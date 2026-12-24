// Lecteur de la Vue du dessus (SPEC §12), chargé à la première ouverture depuis une carte du Fil du match.
// Dérivé de vdd/lecteur.html du moteur. Les positions sont déjà lissées par le moteur : ici, on interpole entre deux images.
import { t } from './lang';
import { a5pres, lisible, positions, vus, type DocVdd, type PlanVdd, type StatsVdd, type Trajectoire } from '../lib/vdd-format';

const NS = 'http://www.w3.org/2000/svg';
const FONDU = 0.4; // s : apparition et disparition d'un joueur
const TRAINEE = 1; // s

type Attrs = Record<string, string | number>;
const el = (nom: string, attrs: Attrs = {}, ...enfants: Element[]) => {
  const e = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...enfants);
  return e;
};

interface Course { debut: number; fin: number; x: number[]; y: number[]; vu: number[] }
const deplier = (tr: Trajectoire): Course => ({ debut: tr.from, fin: tr.from + tr.x.length - 1, x: positions(tr.x), y: positions(tr.y), vu: vus(tr.seen) });
/** Valeur à l'instant k (en images, avec décimales) d'une course. */
const a = (v: number[], k: number) => {
  const i = Math.min(v.length - 1, Math.max(0, Math.floor(k)));
  return v[i] + ((v[i + 1] ?? v[i]) - v[i]) * (k - i);
};
const chemin = (c: Course, k: number, n: number) => {
  const pts: string[] = [];
  for (let i = Math.max(0, Math.ceil(k - n)); i < k; i++) pts.push(`${c.x[i].toFixed(1)},${c.y[i].toFixed(1)}`);
  return [...pts, `${a(c.x, k).toFixed(2)},${a(c.y, k).toFixed(2)}`].join(' ');
};

/** Positions du Match. GitHub Pages sert le .gz tel quel ; certains serveurs le décompressent déjà. */
async function charger(src: string): Promise<DocVdd> {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const brut = await r.arrayBuffer();
  const [m0, m1] = new Uint8Array(brut);
  const flux = new Blob([brut]).stream();
  const doc: unknown = await new Response(m0 === 0x1f && m1 === 0x8b ? flux.pipeThrough(new DecompressionStream('gzip')) : flux).json();
  if (!lisible(doc)) throw new Error('format');
  return doc;
}

function terrain(L: number, W: number, G: number) {
  const bande = (x: number, w: number, k: number) => el('rect', { x, y: 0, width: w, height: W, style: `fill: var(--${k % 2 ? 'pitch-2' : 'pitch'})` });
  const ligne = (x1: number, y1: number, x2: number, y2: number, tirets = '') => el('line', { x1, y1, x2, y2, ...(tirets && { 'stroke-dasharray': tirets }) });
  const m = L / 2;
  return el('g', {},
    bande(-G, G, 1), ...Array.from({ length: Math.round(L / 10) }, (_, k) => bande(k * 10, 10, k)), bande(L, G, 0),
    el('g', { stroke: 'rgb(255 255 255 / 75%)', 'stroke-width': 0.3, fill: 'none' },
      el('rect', { x: -G, y: 0, width: L + 2 * G, height: W }),
      ...[0, 22, m, L - 22, L].map((x) => ligne(x, 0, x, W)),
      ...[5, m - 10, m + 10, L - 5].map((x) => ligne(x, 0, x, W, '1.5 1.5')),
      ...[5, 15, W - 15, W - 5].map((y) => ligne(0, y, L, y, '.8 4'))),
    // Poteaux
    ...[0, L].flatMap((x) => [-2.8, 2.8].map((d) => el('circle', { cx: x, cy: W / 2 + d, r: 0.5, fill: '#fff' }))));
}

/** Prépare un plan : ses éléments SVG, et la fonction qui les place à l'image k. */
function preparer(plan: PlanVdd, doc: DocVdd, options: { trainees: () => boolean; zone: () => boolean }) {
  const { fps, colors } = doc;
  const zone = el('polygon', { fill: 'rgb(255 255 255 / 14%)', stroke: 'rgb(255 255 255 / 45%)', 'stroke-width': 0.3 });
  const joueurs = plan.players.map((p) => {
    const [fond, bord] = colors[p.team];
    const plein = el('circle', { r: 1.25, fill: fond, stroke: bord, 'stroke-width': 0.4 });
    return {
      ...deplier(p), plein,
      point: el('g', {}, el('circle', { r: 1.25, fill: '#9aa39d', stroke: fond, 'stroke-width': 0.4 }), plein),
      trace: el('polyline', { stroke: fond }),
    };
  });
  const balles = plan.ball.map((b) => ({
    ...deplier(b),
    point: el('g', {}, el('ellipse', { rx: 1.5, ry: 0.95, fill: '#7a4419', stroke: '#fff', 'stroke-width': 0.3 }), el('line', { x1: -0.6, x2: 0.6, y1: 0, y2: 0, stroke: '#fff', 'stroke-width': 0.2 })),
    trace: el('polyline', { stroke: '#fff', 'stroke-dasharray': '.6 .6' }),
  }));
  const tous = [...joueurs, ...balles];
  const groupe = el('g', {}, zone,
    el('g', { fill: 'none', 'stroke-width': 0.35, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.45 }, ...tous.map((c) => c.trace)),
    ...tous.map((c) => c.point));
  const present = (c: Course, k: number) => k >= c.debut && k <= c.fin;
  const n = fps * TRAINEE;
  const dessiner = (k: number) => {
    const i = Math.min(plan.frames - 1, Math.floor(k));
    const cam = plan.camera[i], suite = plan.camera[i + 1];
    const lie = cam && suite && suite.length === cam.length && !plan.cuts?.includes(i + 1);
    zone.setAttribute('points', cam && options.zone() ? cam.map((v, j) => (lie ? v + (suite[j] - v) * (k - i) : v).toFixed(1)).join(' ') : '');
    for (const c of tous) {
      const ici = present(c, k), d = k - c.debut;
      c.point.setAttribute('visibility', ici ? 'visible' : 'hidden');
      c.trace.setAttribute('points', ici && options.trainees() ? chemin(c, d, n) : '');
      if (!ici) continue;
      // Un joueur qui entre dans la scène ou en sort en cours de plan apparaît et disparaît en fondu.
      const bords = [c.debut ? d : Infinity, c.fin < plan.frames - 1 ? c.fin - k : Infinity];
      const vu = a(c.vu, d);
      c.point.setAttribute('transform', `translate(${a(c.x, d).toFixed(2)} ${a(c.y, d).toFixed(2)})${'plein' in c ? '' : ' rotate(-25)'}`);
      c.point.setAttribute('opacity', (Math.min(1, ...bords.map((b) => 0.15 + b / (fps * FONDU))) * (0.6 + 0.4 * vu)).toFixed(2));
      if ('plein' in c) (c.plein as Element).setAttribute('opacity', vu.toFixed(2));
    }
    const la = joueurs.filter((c) => present(c, i)), nets = la.filter((c) => c.vu[i - c.debut]).length;
    return { vus: nets, estimes: la.length - nets, cale: !!cam };
  };
  return { groupe, dessiner, images: plan.frames };
}

/** L'action en chiffres : [libellé, valeur], seulement ce que le moteur a jugé assez sûr. */
function chiffres(s: StatsVdd = {}): [string, string][] {
  const m = (v: number) => t(`≈ ${a5pres(v)} m`, `約${a5pres(v)}m`);
  const out: [string, string][] = [];
  if (s.ballStart !== undefined) out.push([t("Départ, distance à la ligne d'essai", '起点からゴールラインまで'), a5pres(s.ballStart) ? m(s.ballStart) : t('Sur la ligne', 'ゴールライン際')]);
  if (s.bestGain) out.push([t('Meilleure avancée du ballon', 'ボールの最大前進'), t(`${m(s.bestGain.metres)} en ${Math.round(s.bestGain.seconds)} s`, `${Math.round(s.bestGain.seconds)}秒で${m(s.bestGain.metres)}`)]);
  if (s.ballWidth !== undefined) out.push([t('Largeur balayée par le ballon', 'ボールが動いた横幅'), m(s.ballWidth)]);
  if (s.defenceWidth !== undefined) out.push([t('Largeur de la défense au départ', '起点での守備ラインの幅'), m(s.defenceWidth)]);
  return out;
}

export interface CarteVdd { rang: number; titre: string; court: string }

/** Branche le lecteur ; rend la fonction qui l'ouvre sur une Action. `cartes()` : celles qu'on peut proposer maintenant. */
export function lecteur(dlg: HTMLDialogElement, cartes: () => CarteVdd[]) {
  const $ = <E extends Element>(s: string) => dlg.querySelector<E>(s)!;
  const svg = $<SVGSVGElement>('.vfig svg'), msg = $<HTMLElement>('.vmsg'), play = $<HTMLButtonElement>('.vplay');
  const pos = $<HTMLInputElement>('.vpos'), temps = $<HTMLElement>('.vtime'), autres = $<HTMLElement>('.vautres'), stats = $<HTMLElement>('.vstats');
  const trainees = $<HTMLInputElement>('.vtr'), zone = $<HTMLInputElement>('.vcam');
  const options = { trainees: () => trainees.checked, zone: () => zone.checked };
  let doc: Promise<DocVdd> | null = null;
  let plans: ReturnType<typeof preparer>[] = [];
  let fps = 5, total = 0, k = 0, vitesse = 0.5, joue = false, avant = 0, demande = 0;

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const dessiner = () => {
    let i = 0, debut = 0;
    while (i < plans.length - 1 && k >= debut + plans[i].images) debut += plans[i++].images;
    plans.forEach((p, j) => p.groupe.setAttribute('display', j === i ? 'inline' : 'none'));
    const p = plans[i], etat = p.dessiner(Math.min(p.images - 1, k - debut));
    msg.textContent = [
      plans.length > 1 && t(`Plan ${i + 1} sur ${plans.length}`, `カット ${i + 1}/${plans.length}`),
      etat.cale || etat.vus + etat.estimes ? t(`${etat.vus} vus, ${etat.estimes} estimés`, `確認 ${etat.vus}人・推定 ${etat.estimes}人`) : t('Terrain non calé sur cette image', 'この場面は位置を特定できません'),
    ].filter(Boolean).join(' · ');
    pos.value = String(k);
    temps.textContent = `${mmss(k / fps)} / ${mmss(total / fps)}`;
    pos.setAttribute('aria-valuetext', temps.textContent);
  };
  const lancer = (oui: boolean) => {
    joue = oui && plans.length > 0;
    play.textContent = joue ? '❚❚' : '▶';
    play.setAttribute('aria-label', joue ? play.dataset.pause! : play.dataset.play!);
    if (!joue) return;
    if (k >= total) k = 0;
    avant = performance.now();
    requestAnimationFrame(avancer);
  };
  const avancer = (la: number) => {
    if (!joue) return;
    k = Math.min(total, k + (Math.max(0, la - avant) / 1000) * vitesse * fps);
    avant = la;
    dessiner();
    if (k >= total) lancer(false);
    else requestAnimationFrame(avancer);
  };

  play.addEventListener('click', () => lancer(!joue));
  pos.addEventListener('input', () => { k = Number(pos.value); if (plans.length) dessiner(); });
  for (const o of [trainees, zone]) o.addEventListener('change', () => { if (plans.length) dessiner(); });
  const vitesses = [...dlg.querySelectorAll<HTMLButtonElement>('.vspeed button')];
  vitesses.forEach((b) => b.addEventListener('click', () => {
    vitesse = Number(b.dataset.r);
    vitesses.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  $('.vclose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { demande++; lancer(false); });

  return async function ouvrir(carte: CarteVdd) {
    const moi = ++demande;
    lancer(false);
    plans = [];
    svg.replaceChildren();
    pos.disabled = play.disabled = true;
    temps.textContent = '';
    stats.hidden = true;
    $('.vtitle').textContent = carte.titre;
    msg.textContent = t('Chargement…', '読み込み中…');
    const liste = cartes();
    autres.hidden = liste.length < 2;
    autres.replaceChildren(...liste.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.court;
      b.setAttribute('aria-label', c.titre);
      b.setAttribute('aria-pressed', String(c.rang === carte.rang));
      b.addEventListener('click', () => ouvrir(c));
      return b;
    }));
    if (!dlg.open) dlg.showModal();
    try {
      const d = await (doc ??= charger(dlg.dataset.src!));
      if (moi !== demande) return; // fermé, ou une autre Action choisie entre-temps
      const [L, W, G] = [d.pitch.length / 10, d.pitch.width / 10, d.pitch.inGoal / 10];
      fps = d.fps;
      const prets = d.actions[carte.rang].sequences.map((s) => preparer(s, d, options));
      svg.setAttribute('viewBox', [-G - 1, -1, L + 2 * G + 2, W + 2].join(' '));
      svg.append(terrain(L, W, G), ...prets.map((p) => p.groupe));
      plans = prets;
      for (const c of ['home', 'away'] as const) $<HTMLElement>(`[data-c="${c}"]`).style.cssText = `background:${d.colors[c][0]};border-color:${d.colors[c][1]}`;
      stats.replaceChildren(...chiffres(d.actions[carte.rang].stats).map(([nom, valeur]) => {
        const bloc = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = nom;
        dd.textContent = valeur;
        bloc.append(dt, dd);
        return bloc;
      }));
      stats.hidden = !stats.childElementCount;
      total = plans.reduce((n, p) => n + p.images, 0) - 1;
      k = 0;
      pos.max = String(total);
      pos.disabled = play.disabled = false;
      dessiner();
      lancer(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      doc = null; // un nouvel appui réessaie
      if (moi === demande) msg.textContent = t('Vue du dessus indisponible pour le moment.', '現在、俯瞰ビューを表示できません。');
    }
  };
}
