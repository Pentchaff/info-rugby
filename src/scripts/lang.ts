// Langue de la page dans le navigateur (attribut lang de <html>, posé par Layout.astro).
export const ja = typeof document !== 'undefined' && document.documentElement.lang === 'ja';
/** Texte dans la langue de la page : t('Texte français', '日本語'). */
export const t = (fr: string, jp: string) => (ja ? jp : fr);
/** Accueil de la langue de la page (/info-rugby/ ou /info-rugby/ja/). */
export const home = () => document.body.dataset.home ?? document.body.dataset.base ?? '/';
