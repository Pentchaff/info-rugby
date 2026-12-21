import { applyCachedBroadcasters } from './gemini';
import { startLive } from './live';
import { t } from './lang';
import { initReplay } from './replay';

// « mis à jour il y a X min »
const upd = document.querySelector<HTMLElement>('[data-updated]');
if (upd?.dataset.updated) {
  const mins = Math.round((Date.now() - new Date(upd.dataset.updated).getTime()) / 60000);
  const txt =
    mins < 1
      ? t("à l'instant", 'たった今')
      : mins < 60
        ? t(`il y a ${mins} min`, `${mins}分前`)
        : mins < 48 * 60
          ? t(`il y a ${Math.round(mins / 60)} h`, `${Math.round(mins / 60)}時間前`)
          : t(`il y a ${Math.round(mins / 1440)} jours`, `${Math.round(mins / 1440)}日前`);
  upd.textContent = t(`Données mises à jour ${txt}`, `データ更新：${txt}`);
}

initReplay();
applyCachedBroadcasters();
startLive();

if ('serviceWorker' in navigator) {
  const base = document.body.dataset.base ?? '/';
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {});
}
