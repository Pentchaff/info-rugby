// Passages vidéo dans le Fil du match (SPEC §11.10) : bandeau d'état, bouton « Vidéo » sur chaque carte
// retrouvée dans le Résumé, et lecteur YouTube intégré avec un bouton par angle.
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
  const cibles = JSON.parse(bar.querySelector('script')?.textContent ?? '[]') as Cible[];
  const msg = bar.querySelector<HTMLElement>('.xmsg')!;
  const go = bar.querySelector<HTMLButtonElement>('.xgo')!;
  let enCours = false;

  const dire = (texte: string, bouton?: string) => {
    msg.textContent = texte;
    go.hidden = !bouton;
    if (bouton) go.textContent = bouton;
  };

  const afficher = (c: PassagesCache) => {
    root.querySelectorAll('.fc .vid').forEach((b) => b.remove());
    let n = 0;
    for (const [k, ps] of Object.entries(c.actions)) {
      const card = root.querySelector<HTMLElement>(`.fc[data-x="${k}"]`);
      if (!card || !ps.length) continue;
      n++;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vid';
      // Court pour tenir dans une carte étroite ; le nombre d'angles en clair pour les lecteurs d'écran.
      b.innerHTML = `<b aria-hidden="true">▶</b><span>${t('Vidéo', '動画')}${ps.length > 1 ? ` · ${ps.length}` : ''}</span>`;
      b.setAttribute('aria-label', ps.length > 1 ? t(`Vidéo, ${ps.length} angles`, `動画、${ps.length}アングル`) : t('Vidéo', '動画'));
      b.addEventListener('click', () => ouvrir(card, ps));
      card.append(b);
    }
    dire(
      n
        ? t(`${n} action${n > 1 ? 's' : ''} sur ${cibles.length} retrouvée${n > 1 ? 's' : ''} dans le résumé : touchez « Vidéo » sur une carte.`, `ハイライトで${cibles.length}件中${n}件のプレーが見つかりました。カードの「動画」をタップ。`)
        : t('Aucune action retrouvée dans le résumé.', 'ハイライトにプレーが見つかりませんでした。'),
      n ? undefined : t('Relancer', '再検索'),
    );
  };

  const lancer = async () => {
    if (enCours) return;
    enCours = true;
    dire(t('Gemini cherche les actions dans le résumé vidéo… (jusqu’à une minute)', 'Gemini がハイライト動画のプレーを検索中…（最大1分）'));
    try {
      afficher(await chercherPassages(videoId, titre, cibles));
      set(ECHEC(videoId), null);
    } catch (e) {
      set(ECHEC(videoId), Date.now());
      dire(t(`La recherche a échoué : ${(e as Error).message}`, `検索に失敗しました：${(e as Error).message}`), t('Réessayer', '再試行'));
    } finally {
      enCours = false;
    }
  };
  go.addEventListener('click', lancer);

  const cache = cachedPassages(videoId);
  if (cache) afficher(cache);
  else if (!getKey()) {
    msg.innerHTML = t(
      `Avec une clé Gemini (<a href="${bar.dataset.xReglages}">Réglages</a>), chaque essai, pénalité ou carton renvoie vers son passage du résumé, ralentis compris.`,
      `Gemini キー（<a href="${bar.dataset.xReglages}">設定</a>）があれば、各トライ・ペナルティ・カードをハイライトの該当場面（リプレイ付き）で見られます。`,
    );
  } else {
    const echec = get<number | null>(ECHEC(videoId), null);
    if (echec && Date.now() - echec < ATTENTE_APRES_ECHEC) dire(t('La dernière recherche a échoué.', '前回の検索は失敗しました。'), t('Réessayer', '再試行'));
    else {
      // Lancée quand le Fil arrive à l'écran : on ne dépense pas le quota pour une page à peine ouverte.
      dire(t('Recherche des actions dans le résumé à l’arrivée sur le Fil.', '試合経過に来るとハイライトのプレーを検索します。'));
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); lancer(); } });
      io.observe(bar);
    }
  }

  // Lecteur
  const frame = dlg.querySelector<HTMLElement>('.xframe')!;
  const pills = dlg.querySelector<HTMLElement>('.xangles')!;
  const jouer = (p: Passage, btn: HTMLButtonElement) => {
    pills.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const f = document.createElement('iframe');
    f.src = embedUrl(videoId, p);
    f.title = titre;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allowFullscreen = true;
    frame.replaceChildren(f);
  };
  const ouvrir = (card: HTMLElement, ps: Passage[]) => {
    const kind = card.querySelector('.kind')?.textContent ?? '';
    const qui = card.querySelector('.pn')?.textContent ?? '';
    const minute = card.closest('.row')?.querySelector('.min')?.textContent ?? '';
    dlg.querySelector('.xtitle')!.textContent = [minute, kind, qui].filter(Boolean).join(' · ');
    let r = 0;
    pills.replaceChildren(...ps.map((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (p.angle !== 'direct') r++;
      b.textContent = p.angle === 'direct' ? t('Direct', 'ライブ') : t(`Ralenti ${r}`, `リプレイ ${r}`);
      b.addEventListener('click', () => jouer(p, b));
      return b;
    }));
    pills.hidden = ps.length < 2;
    dlg.showModal();
    jouer(ps[0], pills.querySelector('button')!);
  };
  const fermer = () => dlg.close();
  dlg.querySelector('.xclose')!.addEventListener('click', fermer);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) fermer(); });
  dlg.addEventListener('close', () => frame.replaceChildren()); // coupe le son
}
