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
document.addEventListener('astro:page-load', () => {
  lenis?.start();
  lenis?.resize();
  ScrollTrigger.refresh();
});

export { gsap, ScrollTrigger, SplitText };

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
      return SplitText.create(el, {
        type: kind === 'chars' ? 'chars,lines' : 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: self => {
          done();
          return gsap.from(kind === 'chars' ? self.chars : self.lines, {
            yPercent: 110, duration: 1, stagger: kind === 'chars' ? 0.03 : 0.08, delay,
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
  const triggers = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]')).map(el =>
    ScrollTrigger.create({
      trigger: el,
      start: 'top 88%',
      once: true,
      onEnter: () => {
        const a = animate(el);
        if (a) created.push(a as unknown as { revert: () => void });
      },
    }),
  );
  return () => {
    triggers.forEach(t => t.kill());
    created.forEach(a => a.revert());
  };
});

// Le socle a démarré : les états initiaux cachés du CSS peuvent s'appliquer.
html.classList.add('motion-ready');
