// Transitions de page avec <ClientRouter /> :
// - type de transition (data-vt sur <html>) : "to-detail" quand on clique une carte d'événement ;
// - rideau houblon de repli quand le navigateur ne gère pas les View Transitions ;
// - classes d'état de <html> conservées d'une page à l'autre (Astro remplace ses attributs) ;
// - focus placé sur le <h1> de la nouvelle page (le router annonce déjà le titre).
import { supportsViewTransitions } from 'astro:transitions/client';

const html = document.documentElement;
const KEEP = ['js', 'motion-ready', 'no-motion', 'lenis', 'lenis-smooth'];
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let vtType: string | null = null;
let navigating = false;

document.addEventListener('astro:before-preparation', event => {
  navigating = true;
  const source = event.sourceElement as Element | undefined;
  vtType = source?.closest('[data-vt-card]') ? 'to-detail' : null;
  if (vtType) html.dataset.vt = vtType;
  else delete html.dataset.vt;

  if (supportsViewTransitions || reduced()) return;
  // Repli : le rideau descend pendant le chargement de la page suivante.
  const curtain = document.querySelector<HTMLElement>('.vt-curtain');
  if (!curtain) return;
  const originalLoader = event.loader;
  event.loader = async () => {
    curtain.style.visibility = 'visible';
    const anim = curtain.animate(
      [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }],
      { duration: 450, easing: 'cubic-bezier(0.7, 0, 0.84, 0)', fill: 'forwards' },
    );
    await Promise.all([originalLoader(), anim.finished.catch(() => {})]);
  };
});

document.addEventListener('astro:before-swap', event => {
  const next = event.newDocument.documentElement;
  for (const c of KEEP) if (html.classList.contains(c)) next.classList.add(c);
  if (vtType) next.dataset.vt = vtType;
});

document.addEventListener('astro:after-swap', () => {
  const curtain = document.querySelector<HTMLElement>('.vt-curtain');
  if (!curtain || curtain.style.visibility !== 'visible') return;
  const anim = curtain.animate(
    [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }],
    { duration: 650, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
  );
  anim.finished.catch(() => {}).then(() => {
    curtain.style.visibility = 'hidden';
    anim.cancel();
  });
});

document.addEventListener('astro:page-load', () => {
  if (!navigating) return;
  navigating = false;
  delete html.dataset.vt;
  vtType = null;
  if (location.hash) return;
  const target = document.querySelector<HTMLElement>('main h1') || document.querySelector<HTMLElement>('main');
  if (target) {
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.dataset.focusTarget = '';
    target.focus({ preventScroll: true });
  }
});
