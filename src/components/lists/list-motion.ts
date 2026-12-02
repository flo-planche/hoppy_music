// Motion des pages de liste (agenda, hubs). Initialisé par page via onPage ; tout passe par
// gsap.matchMedia : rien ne s'exécute avec « réduire les animations » (le socle Reveal fait
// alors des fondus courts) et les effets de pointeur sont réservés aux souris.
// Les états de départ cachés sont posés par lists.css (html.js, hors « réduire les
// animations », levés par le garde-fou .no-motion si le socle ne démarre pas) : ils sont là
// dès le premier rendu. Le JS anime seulement de cet état vers l'état visible (fromTo).
import { gsap, onceInView, onceBatch, arrivalLag, arrivalInstant } from '../../scripts/motion';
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
      // Entrée de page : attend la fin de la transition, ou déjà jouée au retour par l'historique.
      const intro = gsap.timeline({ delay: arrivalLag() + 0.05 })
        .fromTo(frames, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, stagger: 0.14 }, 0)
        .fromTo(frames.map(f => f.querySelector('img')), { scale: 1.18 }, { scale: 1, duration: 1.6, stagger: 0.14 }, 0);
      if (arrivalInstant()) intro.progress(1);
      frames.forEach((f, i) => {
        gsap.to(f.parentElement, {
          y: [-30, 40, -70][i] ?? 0, ease: 'none',
          scrollTrigger: { trigger: f.closest('.lh'), start: 'top top', end: 'bottom top', scrub: true },
        });
      });
    }

    // Le mot « Session » se trace au marqueur (recette 4), une fois par écran.
    // Le titre est découpé en lignes (data-reveal), ce qui recrée le mot : le tracé est une
    // animation CSS (lists.css) lancée par une classe sur le conteneur, qui reste en place.
    $('.lh-title, .ss-series').forEach(box => {
      if (box.querySelector('.session-word')) onceInView(box, () => box.classList.add('is-marked'));
    });

    // Dates qui tombent sèches derrière leur masque, avant le reste de la ligne (recette 6).
    onceBatch($('[data-drop]'), batch => {
        const tl = gsap.timeline();
        batch.forEach((t, i) => {
          tl.fromTo(t.querySelectorAll('.ds-mask > span'), { y: 0, yPercent: 105 }, { yPercent: 0, duration: 0.4, ease: 'power4.out', stagger: 0.05 }, i * 0.06);
        });
        const bodies = batch.map(t => t.parentElement?.querySelector('.ar-body, .af-body')).filter(Boolean) as Element[];
        if (bodies.length) tl.fromTo(bodies, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.5, stagger: 0.06 }, 0.12);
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
      onceInView(y, () => {
        gsap.fromTo(y, { y: 0, yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power4.out' });
      }, 'top 85%');
    });

    // Éditions du festival : photo en parallax dans son cadre, l'année se remplit au scroll.
    $('[data-ed-photo]').forEach(frame => {
      const imgs = frame.querySelectorAll('img');
      if (imgs.length) {
        gsap.fromTo(imgs, { yPercent: -6 }, {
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
      onceInView(list, () => {
        gsap.fromTo(list.children, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: 'power3.out' });
      });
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
