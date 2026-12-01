// Cycle de vie des scripts avec <ClientRouter /> : un module n'est exécuté qu'une fois,
// mais le DOM change à chaque navigation. `onPage` (ré)initialise un comportement à
// chaque page affichée et appelle son nettoyage juste avant que la page soit remplacée.
//
//   import { onPage } from '../scripts/lifecycle';
//   onPage('[data-ma-section]', (root) => {
//     const ac = new AbortController();
//     root.addEventListener('click', ..., { signal: ac.signal });
//     return () => ac.abort();            // nettoyage (facultatif)
//   });

export type Cleanup = void | (() => void);
type Init = { selector: string | null; fn: (root: HTMLElement) => Cleanup };

const inits: Init[] = [];
let cleanups: Array<() => void> = [];
// Vrai entre `astro:page-load` et le remplacement suivant de la page.
let loaded = false;

function run(init: Init) {
  const roots: HTMLElement[] = init.selector
    ? Array.from(document.querySelectorAll<HTMLElement>(init.selector))
    : [document.body];
  for (const root of roots) {
    try {
      const cleanup = init.fn(root);
      if (typeof cleanup === 'function') cleanups.push(cleanup);
    } catch (err) {
      console.error('[hoppy] initialisation impossible', init.selector, err);
    }
  }
}

/**
 * Exécute `fn` pour chaque élément correspondant à `selector` à chaque page affichée
 * (premier chargement et navigations). `selector = null` : une fois par page, sur <body>.
 */
export function onPage(selector: string | null, fn: (root: HTMLElement) => Cleanup) {
  const init = { selector, fn };
  inits.push(init);
  if (loaded) run(init);
}

document.addEventListener('astro:page-load', () => {
  loaded = true;
  inits.forEach(run);
});

document.addEventListener('astro:before-swap', () => {
  loaded = false;
  const list = cleanups;
  cleanups = [];
  for (const c of list.reverse()) {
    try { c(); } catch (err) { console.error('[hoppy] nettoyage impossible', err); }
  }
});
