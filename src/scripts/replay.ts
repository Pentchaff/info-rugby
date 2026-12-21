// Mode replay (SPEC §11.5) : scores masqués partout tant qu'on ne les demande pas.
// La classe html.replay est posée dans <head> (Layout.astro) ; ici : interrupteurs, révélation d'un Match.
import { KEYS, get, set } from './storage';

export const replayOn = () => document.documentElement.classList.contains('replay');

const revealed = () => new Set(get<string[]>(KEYS.revealed, []));

/** Révèle les scores d'un Match, ici et sur les autres pages (mémorisé sur l'appareil). */
export function reveal(id: string) {
  const s = revealed();
  if (!s.has(id)) set(KEYS.revealed, [...s, id].slice(-300));
  document.querySelectorAll<HTMLElement>(`[data-spoil-id="${CSS.escape(id)}"]`).forEach((el) => el.classList.add('revealed'));
  document.dispatchEvent(new CustomEvent('ir:revealed', { detail: id }));
}

export function setReplay(on: boolean) {
  set(KEYS.replay, on);
  document.documentElement.classList.toggle('replay', on);
  // Changer de mode remet les révélations à zéro : en repassant en replay, rien n'est déjà dévoilé.
  set(KEYS.revealed, []);
  document.querySelectorAll<HTMLElement>('[data-spoil-id].revealed').forEach((el) => el.classList.remove('revealed'));
  document.querySelectorAll<HTMLElement>('[data-replay-toggle]').forEach((b) => b.setAttribute('aria-checked', String(on)));
  document.dispatchEvent(new CustomEvent('ir:replay', { detail: on }));
}

export function initReplay() {
  const s = revealed();
  document.querySelectorAll<HTMLElement>('[data-spoil-id]').forEach((el) => {
    if (s.has(el.dataset.spoilId!)) el.classList.add('revealed');
  });
  // Toucher « score masqué » : révèle ce Match sans ouvrir le lien qui l'entoure.
  document.addEventListener('click', (e) => {
    const mask = (e.target as HTMLElement).closest<HTMLElement>('.spoil-mask');
    if (!mask) return;
    const owner = mask.closest<HTMLElement>('[data-spoil-id]');
    if (!owner) return;
    e.preventDefault();
    e.stopPropagation();
    reveal(owner.dataset.spoilId!);
  }, true);
  document.addEventListener('keydown', (e) => {
    const mask = (e.target as HTMLElement).closest?.('.spoil-mask');
    if (mask && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); (mask as HTMLElement).click(); }
  });
  document.querySelectorAll<HTMLElement>('[data-replay-toggle]').forEach((b) => {
    b.setAttribute('aria-checked', String(replayOn()));
    b.addEventListener('click', () => setReplay(!replayOn()));
  });
}
