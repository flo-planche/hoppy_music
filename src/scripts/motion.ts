// Socle motion : GSAP (ScrollTrigger, SplitText) + Lenis, initialisés une seule fois
// pour toute la visite (le router client ne recharge pas la page), et révélations
// [data-reveal] (composant Reveal) recréées à chaque page.
// Les pages importent `gsap`, `ScrollTrigger`, `SplitText`, `lenis`, `MOTION_OK` d'ici.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { onPage } from './lifecycle';

gsap.registerPlugin(ScrollTrigger, SplitText);
gsap.defaults({ ease: 'expo.out', duration: 0.9 });

const html = document.documentElement;
export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
/** Animations de position/échelle autorisées (sinon : fondus courts seulement). */
export const MOTION_OK = () => !reducedMotion.matches;

export let lenis: Lenis | null = null;

function startLenis() {
  if (lenis || !MOTION_OK()) return;
  lenis = new Lenis({ anchors: true, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

function stopLenis() {
  lenis?.destroy();
  lenis = null;
}

startLenis();
reducedMotion.addEventListener('change', () => (MOTION_OK() ? startLenis() : stopLenis()));

// Navigation client : Lenis suspendu pendant le changement de page, recalé ensuite.
document.addEventListener('astro:before-preparation', () => lenis?.stop());
document.addEventListener('astro:after-swap', () => {
  lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
});
// Recalage une image après l'affichage : les déclencheurs créés par les pages (y compris ceux
// des timelines, initialisés au tick suivant) existent alors tous.
let refreshFrame = 0;
document.addEventListener('astro:page-load', () => {
  lenis?.start();
  lenis?.resize();
  cancelAnimationFrame(refreshFrame);
  refreshFrame = requestAnimationFrame(() => { ScrollTrigger.refresh(); toHash(); });
  // Les photos et blocs révélés allongent encore la page juste après : second recalage.
  clearTimeout(hashTimer);
  hashTimer = window.setTimeout(toHash, 500);
});
document.addEventListener('astro:before-swap', () => { cancelAnimationFrame(refreshFrame); clearTimeout(hashTimer); });

// Lien vers une ancre (/qui-sommes-nous/#soutenir) : le navigateur saute à la cible avant que
// la page n'ait sa hauteur définitive, on arrive alors au milieu d'une autre section. On se
// recale sur la cible tant que l'utilisateur n'a pas défilé lui-même.
let hashTimer = 0;
let userScrolled = false;
['wheel', 'touchmove', 'keydown'].forEach(t => window.addEventListener(t, () => { userScrolled = true; }, { passive: true }));
document.addEventListener('astro:before-preparation', () => { userScrolled = false; });
function toHash() {
  if (!location.hash || userScrolled) return;
  let el: HTMLElement | null = null;
  try { el = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return; }
  if (!el) return;
  el.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
  lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
}

export { gsap, ScrollTrigger, SplitText };

/**
 * Joue `fn` une seule fois quand `el` entre dans la vue (ou s'il est déjà dépassé au chargement).
 * À préférer à `once: true` : ScrollTrigger supprime un déclencheur « once » pendant son
 * refresh, ce qui décale sa liste interne et provoque « reading 'end' » quand la page
 * s'ouvre déjà défilée. Ici le déclencheur est supprimé à l'image suivante, hors refresh.
 */
export function onceInView(el: Element, fn: () => void, start = 'top 88%'): ScrollTrigger {
  let played = false;
  return ScrollTrigger.create({
    trigger: el,
    start,
    onEnter: self => {
      if (played) return;
      played = true;
      fn();
      requestAnimationFrame(() => self.kill());
    },
  });
}

/**
 * Équivalent de `ScrollTrigger.batch(targets, { once: true, onEnter })` sans le défaut de `once`
 * (voir onceInView) : chaque élément ne joue qu'une fois, son déclencheur est supprimé ensuite.
 */
export function onceBatch(targets: ArrayLike<Element>, fn: (batch: Element[]) => void, start = 'top 90%'): ScrollTrigger[] {
  const played = new WeakSet<Element>();
  const triggers: ScrollTrigger[] = ScrollTrigger.batch(Array.from(targets), {
    start,
    onEnter: batch => {
      const fresh = batch.filter(el => !played.has(el));
      if (!fresh.length) return;
      fresh.forEach(el => played.add(el));
      fn(fresh);
      requestAnimationFrame(() => triggers.filter(t => fresh.includes(t.trigger as Element)).forEach(t => t.kill()));
    },
  });
  return triggers;
}

/**
 * Option `aria` de SplitText : « auto » pose un aria-label sur l'élément et masque ses morceaux,
 * ce qui est interdit sur un <p> et cache les liens internes. On ne le garde que pour un titre
 * sans lien découpé en lettres ; sinon le texte découpé en lignes ou mots reste lu tel quel.
 */
export function splitAria(el: Element, chars = false): 'auto' | 'none' {
  return chars && el.matches('h1, h2, h3, h4, h5, h6') && !el.querySelector('a') ? 'auto' : 'none';
}

// --- Révélations ------------------------------------------------------------
// data-reveal="up" (défaut) | "fade" | "clip" (photo : masque + dézoom) |
// "lines" / "chars" (titre derrière un masque) | "stagger" (enfants directs) | "pop" (sec, dates)
// data-reveal-delay="0.2" (secondes)

function animate(el: HTMLElement): gsap.core.Animation | SplitText | null {
  const kind = el.dataset.reveal || 'up';
  const delay = Number(el.dataset.revealDelay || 0);
  const done = () => el.classList.add('is-revealed');

  if (!MOTION_OK()) {
    gsap.set(el, { clearProps: 'visibility' });
    return gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'none', delay, onStart: done });
  }

  switch (kind) {
    case 'lines':
    case 'chars': {
      gsap.set(el, { visibility: 'visible', opacity: 1 });
      // « chars » : les lettres restent groupées par mot (inline-block, sans coupure),
      // sinon le navigateur peut passer à la ligne au milieu d'un mot.
      return SplitText.create(el, {
        type: kind === 'chars' ? 'lines,words,chars' : 'lines',
        linesClass: 'split-line',
        wordsClass: 'split-word',
        aria: splitAria(el, kind === 'chars'),
        mask: 'lines',
        autoSplit: true,
        onSplit: self => {
          done();
          return gsap.from(kind === 'chars' ? self.chars : self.lines, {
            // Le masque déborde un peu (accents des capitales, voir motion.css) : départ plus bas.
            yPercent: 140, duration: 1, stagger: kind === 'chars' ? 0.03 : 0.08, delay,
          });
        },
      });
    }
    case 'clip': {
      const img = el.querySelector('img');
      const tl = gsap.timeline({ delay, onStart: done });
      tl.fromTo(el, { opacity: 1, clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2 });
      if (img) tl.fromTo(img, { scale: 1.15 }, { scale: 1, duration: 1.4 }, 0);
      return tl;
    }
    case 'stagger':
      gsap.set(el, { opacity: 1 });
      done();
      return gsap.from(el.children, { opacity: 0, y: 24, duration: 0.7, stagger: 0.06, delay });
    case 'pop':
      return gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.01, delay, onStart: done });
    case 'fade':
      return gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power1.out', delay, onStart: done });
    default:
      return gsap.fromTo(el, { opacity: 0, y: 32 }, { opacity: 1, y: 0, delay, onStart: done });
  }
}

onPage(null, () => {
  const created: Array<{ revert: () => void }> = [];
  const triggers: ScrollTrigger[] = [];
  // Création une image plus tard : la mise en page (polices, images) est posée et les
  // déclencheurs des scripts de page sont initialisés avant le premier refresh.
  const frame = requestAnimationFrame(() => {
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach(el => {
      triggers.push(onceInView(el, () => {
        const a = animate(el);
        if (a) created.push(a as unknown as { revert: () => void });
      }));
    });
  });
  return () => {
    cancelAnimationFrame(frame);
    triggers.forEach(t => t.kill());
    created.forEach(a => a.revert());
  };
});

// Le socle a démarré : les états initiaux cachés du CSS peuvent s'appliquer.
html.classList.add('motion-ready');
