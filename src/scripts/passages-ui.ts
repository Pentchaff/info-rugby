// Passages vidéo dans le Fil du match (SPEC §11.10) : toucher une carte (essai, pénalité, drop, carton)
// ouvre, en surimpression au-dessus du Fil, le lecteur YouTube calé sur son Passage, avec un bouton par angle.
import { getKey } from './gemini';
import { get, set } from './storage';
import { t } from './lang';
import { cachedPassages, chercherPassages, embedUrl, type Cible, type PassagesCache, type Passage } from './passages';

const ECHEC = (videoId: string) => `ir:passages-echec:${videoId}`;
const ATTENTE_APRES_ECHEC = 24 * 3600_000;

export function initPassages() {
  const bar = document.querySelector<HTMLElement>('.fdm .xbar');
  const dlg = document.querySelector<HTMLDialogElement>('.fdm .xdlg');
  if (!bar || !dlg) return;
  const root = bar.closest<HTMLElement>('.fdm')!;
  const videoId = bar.dataset.xVideo!;
  const titre = bar.dataset.xTitle ?? '';
  const reglages = bar.dataset.xReglages ?? '#';
  const cibles = JSON.parse(bar.querySelector('script')?.textContent ?? '[]') as Cible[];
  const msg = bar.querySelector<HTMLElement>('.xmsg')!;
  const go = bar.querySelector<HTMLButtonElement>('.xgo')!;
  const frame = dlg.querySelector<HTMLElement>('.xframe')!;
  const pills = dlg.querySelector<HTMLElement>('.xangles')!;
  const etat = dlg.querySelector<HTMLElement>('.xstate')!;

  let cache: PassagesCache | null = cachedPassages(videoId);
  let recherche: Promise<void> | null = null;
  let erreur: string | null = null;
  let ouverte: HTMLElement | null = null; // carte dont le lecteur est ouvert

  const dire = (texte: string, bouton?: string) => {
    msg.textContent = texte;
    go.hidden = !bouton;
    if (bouton) go.textContent = bouton;
  };
  const sansCle = () =>
    t(
      `Avec une clé Gemini (<a href="${reglages}">Réglages</a>), toucher un essai, une pénalité ou un carton ouvre son passage du résumé, ralentis compris.`,
      `Gemini キー（<a href="${reglages}">設定</a>）があれば、トライ・ペナルティ・カードをタップするとハイライトの該当場面（リプレイ付き）が開きます。`,
    );

  // Cartes touchables : toutes celles qu'on cherche dans le Résumé.
  const cartes = [...root.querySelectorAll<HTMLElement>('.fc[data-x]')];
  for (const c of cartes) {
    c.classList.add('tap');
    c.setAttribute('role', 'button');
    c.tabIndex = 0;
    c.setAttribute('aria-label', `${c.querySelector('.kind')?.textContent ?? ''} ${c.querySelector('.pn')?.textContent ?? ''} · ${t('voir la vidéo', '動画を見る')}`);
    const ouvrirSi = (e: Event) => {
      if ((e.target as HTMLElement).closest('a, button')) return; // le nom du Joueur garde son lien, « Vue du dessus » son bouton
      e.preventDefault();
      ouvrir(c);
    };
    c.addEventListener('click', ouvrirSi);
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') ouvrirSi(e); });
  }

  const marquer = () => {
    root.querySelectorAll('.fc .vbadge').forEach((b) => b.remove());
    if (!cache) return;
    let n = 0;
    for (const [k, ps] of Object.entries(cache.actions)) {
      const card = root.querySelector<HTMLElement>(`.fc[data-x="${k}"]`);
      if (!card || !ps.length) continue;
      n++;
      const b = document.createElement('span');
      b.className = 'vbadge';
      b.setAttribute('aria-hidden', 'true');
      b.textContent = '▶';
      (card.querySelector('.kh') ?? card).append(b);
    }
    dire(
      n
        ? t(`${n} action${n > 1 ? 's' : ''} sur ${cibles.length} retrouvée${n > 1 ? 's' : ''} dans le résumé (▶) : touchez une carte pour la revoir.`, `ハイライトで${cibles.length}件中${n}件のプレーが見つかりました（▶）。カードをタップして再生。`)
        : t('Aucune action retrouvée dans le résumé.', 'ハイライトにプレーが見つかりませんでした。'),
      n ? undefined : t('Relancer', '再検索'),
    );
  };

  const lancer = () => {
    if (recherche) return recherche;
    erreur = null;
    dire(t('Gemini cherche les actions dans le résumé vidéo… (jusqu’à une minute)', 'Gemini がハイライト動画のプレーを検索中…（最大1分）'));
    recherche = chercherPassages(videoId, titre, cibles)
      .then((c) => { cache = c; set(ECHEC(videoId), null); marquer(); })
      .catch((e) => {
        erreur = (e as Error).message;
        set(ECHEC(videoId), Date.now());
        dire(t(`La recherche a échoué : ${erreur}`, `検索に失敗しました：${erreur}`), t('Réessayer', '再試行'));
      })
      .finally(() => { recherche = null; if (ouverte && dlg.open) remplir(ouverte); });
    if (ouverte && dlg.open) remplir(ouverte);
    return recherche;
  };
  go.addEventListener('click', () => { cache = null; lancer(); });

  // Lecteur
  const jouer = (p: Passage, btn: HTMLButtonElement | null) => {
    pills.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const f = document.createElement('iframe');
    f.src = embedUrl(videoId, p);
    f.title = titre;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allowFullscreen = true;
    frame.replaceChildren(f);
  };
  const montrer = (texte: string | null, html = false) => {
    etat.hidden = !texte;
    if (html) etat.innerHTML = texte ?? '';
    else etat.textContent = texte ?? '';
  };
  /** Remplit le lecteur ouvert selon où en est la recherche pour cette carte. */
  const remplir = (card: HTMLElement) => {
    const ps = cache?.actions[Number(card.dataset.x)] ?? [];
    pills.replaceChildren();
    frame.replaceChildren();
    frame.hidden = pills.hidden = true;
    if (ps.length) {
      montrer(null);
      let r = 0;
      pills.replaceChildren(...ps.map((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        if (p.angle !== 'direct') r++;
        b.textContent = p.angle === 'direct' ? t('Direct', 'ライブ') : t(`Ralenti ${r}`, `リプレイ ${r}`);
        b.addEventListener('click', () => jouer(p, b));
        return b;
      }));
      frame.hidden = false;
      pills.hidden = ps.length < 2;
      jouer(ps[0], pills.querySelector('button'));
    } else if (!getKey()) montrer(sansCle(), true);
    else if (recherche) montrer(t('Gemini cherche cette action dans le résumé vidéo… (jusqu’à une minute)', 'Gemini がハイライト動画でこのプレーを検索中…（最大1分）'));
    else if (erreur || !cache) montrer(t(`La recherche a échoué${erreur ? ` : ${erreur}` : ''}. Touchez « Réessayer » au-dessus du Fil.`, `検索に失敗しました${erreur ? `：${erreur}` : ''}。試合経過の上の「再試行」をタップ。`));
    else {
      montrer(t('Cette action n’apparaît pas dans le résumé. Voici le résumé depuis le début :', 'このプレーはハイライトにありません。ハイライトを最初から：'));
      frame.hidden = false;
      jouer({ debut: 0, fin: 0, angle: 'direct' }, null);
    }
  };
  const ouvrir = (card: HTMLElement) => {
    ouverte?.classList.remove('playing');
    ouverte = card;
    card.classList.add('playing');
    const kind = card.querySelector('.kind')?.textContent ?? '';
    const qui = card.querySelector('.pn')?.textContent ?? '';
    const minute = card.closest('.row')?.querySelector('.min')?.textContent ?? '';
    dlg.querySelector('.xtitle')!.textContent = [minute, kind, qui].filter(Boolean).join(' · ');
    if (!dlg.open) dlg.showModal();
    remplir(card);
    // Pas encore cherché (ou échec ancien) : la carte touchée lance la recherche.
    if (!cache && !recherche && getKey()) lancer();
  };
  const fermer = () => dlg.close();
  dlg.querySelector('.xclose')!.addEventListener('click', fermer);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) fermer(); });
  dlg.addEventListener('close', () => { frame.replaceChildren(); ouverte?.classList.remove('playing'); ouverte = null; });

  // Au chargement
  if (cache) marquer();
  else if (!getKey()) msg.innerHTML = sansCle();
  else {
    const echec = get<number | null>(ECHEC(videoId), null);
    if (echec && Date.now() - echec < ATTENTE_APRES_ECHEC) dire(t('La dernière recherche a échoué.', '前回の検索は失敗しました。'), t('Réessayer', '再試行'));
    else {
      // Lancée quand le Fil arrive à l'écran : on ne dépense pas le quota pour une page à peine ouverte.
      dire(t('Recherche des actions dans le résumé à l’arrivée sur le Fil.', '試合経過に来るとハイライトのプレーを検索します。'));
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); if (!cache) lancer(); } });
      io.observe(root.querySelector('.fil') ?? bar);
    }
  }
}
