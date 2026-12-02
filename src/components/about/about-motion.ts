// Motion des pages Qui sommes-nous, Infos pratiques et 404 (docs/veille/motion-recettes.md).
// Sans JS ou avec « réduire les animations », rien n'est caché ; avec JS, les états de départ
// viennent de motion.css (avant le premier rendu). Chaque effet est déclaré dans un
// gsap.matchMedia() annulé au départ de la page.
import { gsap, ScrollTrigger, SplitText } from '../../scripts/motion';
import { onPage } from '../../scripts/lifecycle';

const MOTION = '(prefers-reduced-motion: no-preference)';
const DESKTOP = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
const FINE = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

onPage('[data-about-motion]', root => {
  const mm = gsap.matchMedia();
  // Pas de `once: true` ici : un déclencheur « once » créé alors que la page est déjà
  // défilée (rechargement, retour) se supprime pendant le refresh et le fait échouer
  // (« reading 'end' »). On joue une fois avec toggleActions, et on crée tout une image plus tard.
  const raf = requestAnimationFrame(() => setup(root, mm));
  return () => { cancelAnimationFrame(raf); mm.revert(); };
});

function setup(root: HTMLElement, mm: gsap.MatchMedia) {

  // Recette 2 : photo du hero en parallax lent, le titre se retire en premier.
  mm.add(MOTION, () => {
    root.querySelectorAll<HTMLElement>('[data-parallax]').forEach(hero => {
      const img = hero.querySelectorAll('img');
      const title = hero.querySelector('[data-parallax-title]');
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
      });
      if (img.length) tl.fromTo(img, { yPercent: 0, scale: 1.02 }, { yPercent: 8, scale: 1.1 }, 0);
      if (title) tl.to(title, { yPercent: -30, opacity: 0.2 }, 0);
    });
  });

  // Recette 12 : le récit s'allume mot à mot au rythme du scroll (un seul paragraphe).
  mm.add(MOTION, () => {
    const splits: SplitText[] = [];
    root.querySelectorAll<HTMLElement>('[data-scrub-words]').forEach(el => {
      // aria « none » (pas d'aria-label sur un <p>) ; départ à 0.5 pour garder le contraste.
      splits.push(SplitText.create(el, {
        type: 'words',
        aria: 'none',
        autoSplit: true,
        onSplit: self => gsap.fromTo(self.words, { opacity: 0.5 }, {
          opacity: 1, ease: 'none', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 50%', scrub: true },
        }),
      }));
    });
    return () => splits.forEach(s => s.revert());
  });

  // Frise : le trait se dessine au scroll, les années tombent sèches derrière leur masque.
  mm.add(MOTION, () => {
    root.querySelectorAll<HTMLElement>('[data-timeline]').forEach(list => {
      const line = list.querySelector('[data-timeline-line]');
      if (line) {
        gsap.fromTo(line, { scaleY: 0 }, {
          scaleY: 1, ease: 'none', transformOrigin: 'top center',
          scrollTrigger: { trigger: list, start: 'top 75%', end: 'bottom 60%', scrub: 0.4 },
        });
      }
      list.querySelectorAll<HTMLElement>('[data-timeline-year]').forEach(year => {
        const num = year.querySelector('[data-timeline-num]');
        const items = year.querySelectorAll('[data-timeline-item]');
        const tl = gsap.timeline({ scrollTrigger: { trigger: year, start: 'top 82%', toggleActions: 'play none none none' } });
        // États de départ posés par motion.css (avant le premier rendu) : on anime vers le visible.
        if (num) tl.fromTo(num, { y: 0, yPercent: 105 }, { yPercent: 0, duration: 0.4, ease: 'power4.out' });
        if (items.length) tl.fromTo(items, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.5, stagger: 0.07 }, '<0.12');
      });
    });
  });

  // Recette 9 : colonnes de la mosaïque à contre-sens (desktop).
  mm.add(DESKTOP, () => {
    root.querySelectorAll<HTMLElement>('[data-counter-cols]').forEach(wall => {
      wall.querySelectorAll<HTMLElement>('[data-col]').forEach((col, i) => {
        const up = i % 2 === 0;
        gsap.fromTo(col, { yPercent: up ? 5 : -5 }, {
          yPercent: up ? -5 : 5, ease: 'none',
          scrollTrigger: { trigger: wall, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });
  });

  // Recette 4 : le mot « Session » se trace au marqueur.
  mm.add(MOTION, () => {
    root.querySelectorAll<HTMLElement>('.session-word[data-marker]').forEach(el => {
      gsap.fromTo(el,
        { clipPath: 'inset(-20% 100% -20% -5%)', rotate: -2 },
        { clipPath: 'inset(-20% -5% -20% -5%)', rotate: 0, duration: 0.7, ease: 'steps(9)',
          scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none none' } });
    });
  });

  // Recette 6 : lignes de tableau qui tombent sèches, la date d'abord.
  mm.add(MOTION, () => {
    const rows = root.querySelectorAll<HTMLElement>('[data-dry-row]');
    if (!rows.length) return;
    const first = (els: Element[]) => els.map(r => r.querySelector('[data-dry-first]')).filter(Boolean) as Element[];
    const rest = (els: Element[]) => els.flatMap(r => Array.from(r.querySelectorAll('[data-dry-rest]')));
    const all = Array.from(rows);
    // Même état que motion.css (posé avant le premier rendu) : rien ne bouge à l'écran ici.
    gsap.set(first(all), { y: 0, yPercent: 100 });
    gsap.set(rest(all), { opacity: 0, x: -10 });
    const triggers = ScrollTrigger.batch(rows, {
      start: 'top 92%',
      onEnter: batch => {
        gsap.timeline()
          .to(first(batch), { yPercent: 0, duration: 0.35, ease: 'power4.out', stagger: 0.05 })
          .to(rest(batch), { opacity: 1, x: 0, duration: 0.45, stagger: 0.03 }, '<0.1');
      },
    });
    return () => triggers.forEach(t => t.kill());
  });

  // Recette 7 : la photo de l'action suit le pointeur au survol d'une ligne (desktop).
  mm.add(FINE, () => {
    const box = root.querySelector<HTMLElement>('[data-pointer-photo]');
    const img = box?.querySelector('img');
    if (!box || !img) return;
    const ac = new AbortController();
    gsap.set(box, { xPercent: 12, yPercent: -55, scale: 0.85, rotate: -3 }); // à droite du pointeur : le titre de la ligne reste lisible
    const xTo = gsap.quickTo(box, 'x', { duration: 0.55, ease: 'power3' });
    const yTo = gsap.quickTo(box, 'y', { duration: 0.55, ease: 'power3' });
    window.addEventListener('pointermove', e => { xTo(e.clientX); yTo(e.clientY); }, { signal: ac.signal });
    root.querySelectorAll<HTMLElement>('[data-photo]').forEach(row => {
      row.addEventListener('pointerenter', () => {
        if (img.getAttribute('src') !== row.dataset.photo) img.src = row.dataset.photo || '';
        gsap.to(box, { autoAlpha: 1, scale: 1, rotate: row.dataset.tilt ? Number(row.dataset.tilt) : 2, duration: 0.45 });
      }, { signal: ac.signal });
      row.addEventListener('pointerleave', () => {
        gsap.to(box, { autoAlpha: 0, scale: 0.85, duration: 0.25, ease: 'expo.in' });
      }, { signal: ac.signal });
    });
    return () => { ac.abort(); gsap.set(box, { autoAlpha: 0 }); };
  });

  ScrollTrigger.refresh();
}
