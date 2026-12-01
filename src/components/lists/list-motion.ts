// Motion des pages de liste (agenda, hubs). Initialisé par page via onPage ; tout passe par
// gsap.matchMedia : rien ne s'exécute avec « réduire les animations » (le socle Reveal fait
// alors des fondus courts) et les effets de pointeur sont réservés aux souris.
// Aucun contenu n'est masqué en CSS : les états de départ sont posés par GSAP, donc sans JS
// (ou si le CDN/bundle manque) tout reste visible.
import { gsap, ScrollTrigger } from '../../scripts/motion';
import { onPage } from '../../scripts/lifecycle';

const MOTION = '(prefers-reduced-motion: no-preference)';
const FINE = '(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)';

onPage('[data-list-page]', root => {
  const mm = gsap.matchMedia();
  const $ = <T extends Element = HTMLElement>(sel: string) => Array.from(root.querySelectorAll<T>(sel)) as unknown as T[];

  mm.add(MOTION, () => {
    // Hero plein cadre : la photo descend plus lentement que la page.
    $('.lh--full [data-lh-crop] img').forEach(img => {
      gsap.to(img, {
        yPercent: 10, ease: 'none',
        scrollTrigger: { trigger: img.closest('.lh'), start: 'top top', end: 'bottom top', scrub: true },
      });
    });

    // Mosaïque de l'agenda : les cadres s'ouvrent de bas en haut, décalés, puis dérivent
    // à des vitesses différentes au scroll (colonnes à contre-sens, en plus doux).
    const frames = $('.lh--mosaic .lh-crop');
    if (frames.length) {
      gsap.fromTo(frames, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, stagger: 0.14, delay: 0.05 });
      gsap.from(frames.map(f => f.querySelector('img')), { scale: 1.18, duration: 1.6, stagger: 0.14, delay: 0.05 });
      frames.forEach((f, i) => {
        gsap.to(f.parentElement, {
          y: [-30, 40, -70][i] ?? 0, ease: 'none',
          scrollTrigger: { trigger: f.closest('.lh'), start: 'top top', end: 'bottom top', scrub: true },
        });
      });
    }

    // Le mot « Session » se trace au marqueur (recette 4), une fois par écran.
    $('.lh-title .session-word, .ss-series .session-word').forEach(el => {
      gsap.fromTo(el,
        { clipPath: 'inset(-10% 100% -10% -5%)', rotate: -2 },
        { clipPath: 'inset(-10% -5% -10% -5%)', rotate: 0, duration: 0.7, ease: 'steps(9)', delay: el.closest('.lh') ? 0.6 : 0,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });

    // Dates qui tombent sèches derrière leur masque, avant le reste de la ligne (recette 6).
    ScrollTrigger.batch($('[data-drop]'), {
      start: 'top 90%',
      once: true,
      onEnter: batch => {
        const tl = gsap.timeline();
        batch.forEach((t, i) => {
          tl.from(t.querySelectorAll('.ds-mask > span'), { yPercent: 105, duration: 0.4, ease: 'power4.out', stagger: 0.05 }, i * 0.06);
        });
        const bodies = batch.map(t => t.parentElement?.querySelector('.ar-body, .af-body')).filter(Boolean) as Element[];
        if (bodies.length) tl.from(bodies, { opacity: 0, x: -14, duration: 0.5, stagger: 0.06 }, 0.12);
      },
    });

    // Frise des archives : le fil se dessine au rythme du scroll.
    $('[data-timeline-line]').forEach(line => {
      gsap.fromTo(line, { scaleY: 0 }, {
        scaleY: 1, ease: 'none', transformOrigin: '50% 0%',
        scrollTrigger: { trigger: line.parentElement, start: 'top 75%', end: 'bottom 60%', scrub: 0.4 },
      });
    });

    // Années de la frise : apparition sèche, légère montée.
    $('[data-year]').forEach(y => {
      gsap.from(y, { yPercent: 40, opacity: 0, duration: 0.5, ease: 'power4.out', scrollTrigger: { trigger: y, start: 'top 85%', once: true } });
    });

    // Éditions du festival : photo en parallax dans son cadre, l'année se remplit au scroll.
    $('[data-ed-photo]').forEach(frame => {
      const img = frame.querySelector('img');
      if (img) {
        gsap.fromTo(img, { yPercent: -6 }, {
          yPercent: 6, ease: 'none',
          scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      }
    });

    // Années en contour qui se remplissent au rythme du scroll (variable CSS --fill).
    $('[data-fill]').forEach(el => {
      const trigger = el.closest('[data-ed-photo]') || el;
      gsap.fromTo(el, { '--fill': 0 }, {
        '--fill': 100, ease: 'none',
        scrollTrigger: { trigger, start: 'top 80%', end: trigger === el ? 'top 30%' : 'bottom 50%', scrub: 0.5 },
      });
    });

    // Programmation : noms en cascade courte.
    $('[data-names]').forEach(list => {
      gsap.from(list.children, { opacity: 0, y: 12, duration: 0.45, stagger: 0.04, ease: 'power3.out', scrollTrigger: { trigger: list, start: 'top 88%', once: true } });
    });

    // L'année annoncée glisse à contre-sens du scroll.
    $('.an-year').forEach(y => {
      gsap.fromTo(y, { xPercent: -4 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: y.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  });

  // Carte : la photo glisse de quelques pixels sous le pointeur (recette 13), sans ombre ni 3D.
  mm.add(FINE, () => {
    const ac = new AbortController();
    $('[data-drift]').forEach(frame => {
      const img = frame.querySelector('img');
      if (!img) return;
      const xTo = gsap.quickTo(img, 'x', { duration: 0.7, ease: 'power3' });
      const yTo = gsap.quickTo(img, 'y', { duration: 0.7, ease: 'power3' });
      const card = frame.closest<HTMLElement>('[data-vt-card]') || frame;
      card.addEventListener('pointermove', e => {
        const r = frame.getBoundingClientRect();
        xTo(((e.clientX - r.left) / r.width - 0.5) * -16);
        yTo(((e.clientY - r.top) / r.height - 0.5) * -12);
      }, { signal: ac.signal });
      card.addEventListener('pointerleave', () => { xTo(0); yTo(0); }, { signal: ac.signal });
    });
    return () => ac.abort();
  });

  return () => mm.revert();
});
