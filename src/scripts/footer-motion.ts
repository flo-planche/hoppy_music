// Pied de page : les photos de la rangée Instagram glissent en sens contraire au défilement,
// et le grand « HOPPY MUSIC » monte lettre par lettre, lié au scroll (il est entier quand on
// atteint le bas de la page). Transformations seulement : aucune incidence sur la mise en page.
// Avec prefers-reduced-motion : rien ne bouge, tout est affiché d'emblée.
import { gsap, MOTION_OK } from './motion';
import { onPage } from './lifecycle';

onPage('[data-footer]', footer => {
  if (!MOTION_OK()) return;
  const tweens: gsap.core.Animation[] = [];

  const row = footer.querySelector('.ft-insta-row');
  const shots = footer.querySelectorAll<HTMLElement>('.ft-insta-shot');
  if (row && shots.length) {
    tweens.push(gsap.fromTo(shots,
      { yPercent: i => (i % 2 ? -6 : 8) },
      {
        yPercent: i => (i % 2 ? 6 : -4),
        ease: 'none',
        scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
      }));
  }

  const word = footer.querySelector('.ft-word');
  const chars = footer.querySelectorAll<HTMLElement>('.ft-word-c');
  if (word && chars.length) {
    tweens.push(gsap.fromTo(chars,
      { y: 0, yPercent: 105 },
      {
        yPercent: 0,
        ease: 'power3.out',
        stagger: { each: 0.06, from: 'center' },
        scrollTrigger: { trigger: word, start: 'top bottom', end: 'bottom bottom', scrub: 0.8 },
      }));
  }

  return () => tweens.forEach(t => {
    t.scrollTrigger?.kill();
    t.revert();
  });
});
