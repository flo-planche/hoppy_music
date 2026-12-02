// Transitions de page avec <ClientRouter /> :
// - type de transition (data-vt sur <html>), décidé juste avant l'échange du DOM :
//   « to-detail » vers une page d'événement, « to-list » en la quittant, sinon rideau par défaut ;
// - mode d'arrivée (data-arrive) lu par motion.ts : « lag » (les révélations des éléments déjà
//   à l'écran attendent que la nouvelle page soit découverte) ou « instant » (retour ou avance
//   dans l'historique : la page revient telle qu'on l'a laissée, sans rejouer son entrée) ;
// - rideau houblon de repli quand le navigateur ne gère pas les View Transitions ;
// - classes d'état de <html> conservées d'une page à l'autre (Astro remplace ses attributs) ;
// - focus placé sur le <h1> de la nouvelle page (le router annonce déjà le titre) ;
// - photo partagée carte ↔ hero : seule la carte cliquée (ou, au retour, la carte de
//   l'événement qu'on quitte) porte son view-transition-name, et seulement si elle est à
//   l'écran après l'échange. Les autres cartes n'en ont pas, sinon toutes les photos de la
//   liste « partent » pendant la transition (ou la photo du hero file hors de l'écran).
import { supportsViewTransitions } from 'astro:transitions/client';

const html = document.documentElement;
const KEEP = ['js', 'motion-ready', 'no-motion', 'lenis', 'lenis-smooth'];
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let vtType: string | null = null;
let arrive: 'lag' | 'instant' = 'lag';
let navigating = false;
const isEventPage = (root: ParentNode) => !!root.querySelector('[data-event-page]');

// --- Photos partagées -----------------------------------------------------------
// Une photo de carte (dans [data-vt-card] ou un lien) déclare son nom dans data-vt-name
// (EventCard, PhotoCard, cartes d'événement) ; un nom posé en style inline par un autre
// composant y est rangé au chargement. Le hero de la page d'événement garde le sien.
const CARD = '[data-vt-card], a[href]';

function cardPhotos(root: ParentNode) {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-vt-name], [style*="view-transition-name"]'))
    .filter(el => el.parentElement?.closest(CARD));
}

function setName(el: HTMLElement, on: boolean) {
  if (on && el.dataset.vtName) {
    el.style.setProperty('view-transition-name', el.dataset.vtName);
    el.style.setProperty('view-transition-class', 'event-photo');
  } else {
    el.style.removeProperty('view-transition-name');
    el.style.removeProperty('view-transition-class');
  }
}

/** Retire les noms de toutes les cartes de `root` ; seule `keep` (nom) reste active. */
function sharePhotos(root: ParentNode, keep?: string | null) {
  for (const el of cardPhotos(root)) {
    const inline = el.style.getPropertyValue('view-transition-name');
    if (!el.dataset.vtName && inline && inline !== 'none') el.dataset.vtName = inline;
    setName(el, !!keep && el.dataset.vtName === keep);
  }
}

/** Nom de la photo partagée de la page qu'on quitte : carte cliquée, sinon hero d'événement. */
function activeName(root: ParentNode) {
  const named = (el: HTMLElement) => el.style.getPropertyValue('view-transition-name');
  const card = cardPhotos(root).find(named);
  const hero = root.querySelector<HTMLElement>('[style*="view-transition-class: event-photo"]');
  return (card && named(card)) || (hero && named(hero)) || null;
}

// Premier affichage : on range les noms inline. Les pages suivantes sont traitées avant
// l'échange (astro:before-swap), sans toucher la carte qui reçoit la photo au retour.
document.addEventListener('astro:page-load', () => sharePhotos(document), { once: true });

document.addEventListener('astro:before-preparation', event => {
  navigating = true;
  const source = event.sourceElement as Element | undefined;
  // Au clic sur une carte : sa photo seule prend le nom, juste avant la capture de l'ancienne page.
  const card = source?.closest(CARD);
  const photo = card ? (cardPhotos(card)[0] || cardPhotos(card.closest('[data-vt-card]') || card)[0]) : undefined;
  sharePhotos(document, photo?.dataset.vtName ?? null);
  // La photo part de son cadre tel qu'il est au repos : sans le zoom ni le glissement du
  // survol (sinon, hors du cadre qui la rognait, elle déborderait au départ du trajet).
  photo?.setAttribute('data-vt-leaving', '');
  // Retour ou avance dans l'historique : la page revient en l'état, sans rejouer son entrée.
  arrive = event.navigationType === 'traverse' ? 'instant' : 'lag';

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
  // Nouvelle page : seule la carte qui correspond à la photo partagée de l'ancienne page
  // (hero quitté au retour vers une liste, ou carte cliquée) garde son nom.
  sharePhotos(event.newDocument, activeName(document));
  const next = event.newDocument.documentElement;
  for (const c of KEEP) if (html.classList.contains(c)) next.classList.add(c);
  // Le type est posé sur le <html> entrant : les pseudo-éléments de la transition sont
  // stylés après l'échange, d'après ce document.
  vtType = isEventPage(event.newDocument) ? 'to-detail' : isEventPage(document) ? 'to-list' : null;
  if (vtType) next.dataset.vt = vtType;
  // Transition en cours : les états cachés (CSS) sont posés dès le premier rendu de la
  // nouvelle page, et les révélations des éléments à l'écran attendent ou se terminent d'emblée.
  if (html.hasAttribute('data-vt-running')) {
    next.dataset.vtRunning = '';
    next.dataset.arrive = arrive;
  }
});

// Après l'échange (et la restauration du défilement), avant le premier rendu de la nouvelle
// page : une photo partagée hors de l'écran perd son nom (sinon la photo du hero file hors
// champ), et le bloc révélé qui contient la photo d'arrivée s'affiche d'emblée (sinon la photo
// se poserait puis disparaîtrait pour rejouer sa révélation).
document.addEventListener('astro:after-swap', () => {
  if (html.hasAttribute('data-vt-running')) {
    for (const el of cardPhotos(document)) {
      if (!el.style.getPropertyValue('view-transition-name')) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight || r.width === 0) setName(el, false);
      else el.closest<HTMLElement>('[data-reveal]')?.setAttribute('data-vt-landed', '');
    }
  }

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

// Le type de transition doit rester posé jusqu'à la fin de l'animation : astro:page-load
// arrive dès l'échange du DOM, avant que les pseudo-éléments ne démarrent. On le retire
// quand la View Transition est terminée (ou tout de suite sans View Transitions).
let pendingVT: Promise<unknown> | null = null;
const start = document.startViewTransition?.bind(document);
if (start) {
  document.startViewTransition = ((arg: Parameters<typeof start>[0]) => {
    const t = start(arg);
    html.dataset.vtRunning = '';
    pendingVT = t.finished.catch(() => {}).then(() => {
      const root = document.documentElement;
      delete root.dataset.vtRunning;
      delete root.dataset.arrive;
    });
    return t;
  }) as typeof document.startViewTransition;
}

function clearType() {
  const done = pendingVT;
  pendingVT = null;
  const clear = () => { if (!navigating) { delete document.documentElement.dataset.vt; vtType = null; } };
  if (done) done.then(clear);
  else clear();
}

document.addEventListener('astro:page-load', () => {
  if (!navigating) return;
  navigating = false;
  clearType();
  if (location.hash) return;
  const target = document.querySelector<HTMLElement>('main h1') || document.querySelector<HTMLElement>('main');
  if (target) {
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.dataset.focusTarget = '';
    target.focus({ preventScroll: true });
    // Titre pas encore focusable (révélation en cours) : on réessaie à l'image suivante, puis <main>.
    if (document.activeElement !== target) {
      requestAnimationFrame(() => {
        target.focus({ preventScroll: true });
        if (document.activeElement !== target) document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
      });
    }
  }
});
