// Motion des pages d'événement (docs/veille/motion-recettes.md). Rythme lié au contenu :
// titre qui monte derrière un masque puis « Session » tracé au feutre, date qui tombe sèche,
// photo du hero en parallax lent, texte d'intro qui s'allume au scroll, fiche en stagger court,
// setlist (filet qui se trace, nom qui monte), photo d'artiste qui suit le pointeur,
// bandeau d'artistes accéléré par le scroll, galerie révélée par masque + dézoom.
// Avec « réduire les animations » : rien ne bouge, tout est visible (seuls les contrôles restent).
import { gsap, ScrollTrigger, SplitText, onceInView, onceBatch, splitAria } from '../../scripts/motion';
import { onPage } from '../../scripts/lifecycle';

const MOTION = '(prefers-reduced-motion: no-preference)';
const FINE = '(hover: hover) and (pointer: fine)';

onPage('[data-event-page]', root => {
  const ac = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, type: K | string, fn: (ev: Event) => void) =>
    el.addEventListener(type, fn, { signal: ac.signal });
  const splits: SplitText[] = [];
  const ctx = gsap.context(() => {}, root);
  const mm = gsap.matchMedia(root);

  // --- Bandeau : bouton pause (toujours actif) -----------------------------------
  const marquee = root.querySelector<HTMLElement>('[data-ev-marquee]');
  const pause = marquee?.querySelector<HTMLButtonElement>('[data-ev-marquee-pause]');
  if (marquee && pause) {
    on(pause, 'click', () => {
      const paused = marquee.classList.toggle('is-paused');
      pause.toggleAttribute('data-paused', paused);
      pause.textContent = paused ? 'Lecture' : 'Pause';
    });
  }

  // --- Autres éditions : nom de transition partagé posé au clic seulement ------------
  root.querySelectorAll<HTMLAnchorElement>('.ev-card-link').forEach(card => {
    on(card, 'click', () => {
      const img = card.querySelector<HTMLElement>('[data-vt-name]');
      if (!img) return;
      img.style.setProperty('view-transition-name', img.dataset.vtName!);
      img.style.setProperty('view-transition-class', 'event-photo');
    });
  });

  // --- Barre de réservation : visible une fois le hero passé, masquée près du CTA final ---
  const bar = root.querySelector<HTMLElement>('[data-ev-ticketbar]');
  const hero = root.querySelector<HTMLElement>('[data-ev-hero]');
  if (bar && hero) {
    ctx.add(() => {
      bar.classList.add('is-hidden');
      let pastHero = false;
      let atEnd = false;
      const sync = () => bar.classList.toggle('is-hidden', !pastHero || atEnd);
      ScrollTrigger.create({ trigger: hero, start: 'bottom 70%', onEnter: () => { pastHero = true; sync(); }, onLeaveBack: () => { pastHero = false; sync(); } });
      const end = root.querySelector('.ev-end-ticket');
      if (end) ScrollTrigger.create({ trigger: end, start: 'top bottom', end: 'max', onToggle: self => { atEnd = self.isActive; sync(); } });
    });
  }

  mm.add({ motion: MOTION, fine: FINE }, context => {
    const { motion, fine } = context.conditions as { motion: boolean; fine: boolean };
    if (!motion) return;
    root.classList.add('is-armed');
    // Arrivée depuis une carte : la photo s'agrandit d'abord (motion.css), le texte suit.
    const lag = document.documentElement.dataset.vt === 'to-detail' ? 0.1 : 0;

    // 1. Hero : titre ligne par ligne derrière un masque, puis le mot « Session » au feutre.
    const title = root.querySelector<HTMLElement>('[data-ev-title]');
    if (title) {
      gsap.set(title, { opacity: 1, animation: 'none' });
      splits.push(SplitText.create(title, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        aria: splitAria(title),
        autoSplit: true,
        onSplit: self => gsap.from(self.lines, { yPercent: 115, duration: 0.9, stagger: 0.08, delay: 0.08 + lag }),
      }));
      const word = title.querySelector('.session-word');
      if (word) {
        gsap.fromTo(word,
          { clipPath: 'inset(-20% 100% -20% -5%)', rotate: -2 },
          { clipPath: 'inset(-20% -5% -20% -5%)', rotate: 0, duration: 0.7, ease: 'steps(9)', delay: 0.5 + lag });
      }
    }
    gsap.from(root.querySelectorAll('.ev-hero .breadcrumb'), { opacity: 0, y: -8, duration: 0.6, ease: 'power2.out', delay: 0.05 + lag });
    gsap.from(root.querySelectorAll('.ev-tag'), { opacity: 0, duration: 0.4, stagger: 0.08, ease: 'power1.out', delay: 0.2 + lag });
    const heroExtras = root.querySelectorAll('.ev-hero-cta, .ev-hero-credit');
    if (heroExtras.length) gsap.from(heroExtras, { opacity: 0, y: 10, duration: 0.6, stagger: 0.1, ease: 'power2.out', delay: 0.7 + lag });
    // Date : apparition sèche, le jour tombe derrière son masque.
    const day = root.querySelector('.ev-hero-day');
    if (day) gsap.from(day, { yPercent: 105, duration: 0.45, ease: 'power4.out', delay: 0.35 + lag });
    gsap.from(root.querySelectorAll('.ev-hero-month, .ev-hero-when, .ev-hero-where'), { opacity: 0, duration: 0.01, stagger: 0.12, delay: 0.5 + lag });

    // 2. Hero : la photo descend moins vite que la page, le texte se retire en premier.
    if (hero) {
      gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }, defaults: { ease: 'none' } })
        .to(hero.querySelector('[data-hero-img]'), { yPercent: 14, scale: 1.08 }, 0)
        .to(hero.querySelector('.ev-hero-inner'), { yPercent: -18, opacity: 0.1 }, 0);
    }

    // 12. Le résumé s'allume mot à mot (un seul texte par page).
    root.querySelectorAll<HTMLElement>('[data-ev-words]').forEach(el => {
      // aria « none » : un <p> ne peut pas porter d'aria-label, le texte reste lu tel quel.
      // Départ à 0.5 : le texte pas encore « allumé » garde un contraste suffisant (WCAG 1.4.3).
      splits.push(SplitText.create(el, {
        type: 'words',
        aria: 'none',
        autoSplit: true,
        onSplit: self => gsap.fromTo(self.words, { opacity: 0.5 }, {
          opacity: 1, ease: 'none', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 50%', scrub: true },
        }),
      }));
    });

    // 1. Intertitres de section.
    root.querySelectorAll<HTMLElement>('[data-ev-lines]').forEach(el => {
      let played = false;
      let tween: gsap.core.Tween | undefined;
      splits.push(SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        aria: splitAria(el),
        autoSplit: true,
        onSplit: self => {
          tween = gsap.from(self.lines, { yPercent: 110, duration: 0.95, stagger: 0.08, paused: !played });
          return tween;
        },
      }));
      onceInView(el, () => { played = true; tween?.play(); });
    });

    // 6. Fiches (infos pratiques, sur place) : lignes courtes et sèches.
    root.querySelectorAll<HTMLElement>('[data-ev-stagger]').forEach(list => {
      const tween = gsap.from(list.children, { y: 14, opacity: 0, duration: 0.45, ease: 'power3.out', stagger: 0.05, paused: true });
      onceInView(list, () => tween.play());
    });

    // Setlist : le filet se trace, puis le nom monte.
    onceBatch(root.querySelectorAll('.ev-act'), rows => {
        gsap.fromTo(rows, { '--rule': 0 }, { '--rule': 1, duration: 0.9, stagger: 0.08, ease: 'expo.out' });
        gsap.from(rows.map(r => r.querySelector('.ev-act-name > *')), { yPercent: 100, duration: 0.8, stagger: 0.08, delay: 0.05 });
        const details = rows.flatMap(r => Array.from(r.querySelectorAll('.ev-act-meta, .ev-act-desc, .ev-act-links')));
        if (details.length) gsap.from(details, { opacity: 0, duration: 0.6, stagger: 0.08, delay: 0.25, ease: 'power1.out' });
    });

    // 3. Galerie : chaque photo s'ouvre de bas en haut et se pose (1.15 → 1).
    const shots = gsap.utils.toArray<HTMLElement>('[data-ev-shot]', root);
    gsap.set(shots, { clipPath: 'inset(100% 0% 0% 0%)' });
    onceBatch(shots, batch => {
      gsap.to(batch, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, stagger: 0.1 });
      gsap.fromTo(batch.map(f => f.querySelector('img')), { scale: 1.15 }, { scale: 1, duration: 1.4, stagger: 0.1 });
    }, 'top 92%');

    // Cartes des autres éditions : clip latéral, plus lent.
    onceBatch(root.querySelectorAll('.ev-card-media'), batch => {
      gsap.fromTo(batch, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, stagger: 0.12, ease: 'expo.inOut' });
    });

    // 5. Bandeau : vitesse liée au scroll, sens inversé quand on remonte.
    const anim = marquee?.querySelector('.ev-marquee-track')?.getAnimations()[0];
    if (marquee && anim) {
      ScrollTrigger.create({
        trigger: marquee, start: 'top bottom', end: 'bottom top',
        onUpdate(self) {
          if (marquee.classList.contains('is-paused')) return;
          const boost = Math.min(Math.abs(self.getVelocity()) / 400, 5);
          anim.playbackRate = self.direction * (1 + boost);
          gsap.to(anim, { playbackRate: self.direction, duration: 0.9, ease: 'power2.out', overwrite: true });
        },
      });
    }

    if (fine) {
      // 7. La photo de l'artiste suit le pointeur sur la setlist.
      const box = root.querySelector<HTMLElement>('[data-ev-pointer]');
      const img = box?.querySelector('img');
      if (box && img) {
        gsap.set(box, { xPercent: 12, yPercent: -50, scale: 0.85, rotate: -3 });
        const xTo = gsap.quickTo(box, 'x', { duration: 0.55, ease: 'power3' });
        const yTo = gsap.quickTo(box, 'y', { duration: 0.55, ease: 'power3' });
        let px = -1;
        let py = -1;
        let current: HTMLElement | null = null;
        const show = (row: HTMLElement | null) => {
          if (row === current) return;
          current = row;
          if (row) {
            img.src = row.dataset.photo!;
            gsap.to(box, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.45, overwrite: 'auto' });
          } else {
            gsap.to(box, { autoAlpha: 0, scale: 0.85, rotate: -3, duration: 0.25, ease: 'expo.in', overwrite: 'auto' });
          }
        };
        // La ligne sous le pointeur, recalculée aussi au défilement (le pointeur ne bouge pas).
        const hit = () => show(px < 0 ? null : (document.elementFromPoint(px, py)?.closest<HTMLElement>('.ev-act[data-photo]') ?? null));
        on(window, 'pointermove', ev => { const p = ev as PointerEvent; px = p.clientX; py = p.clientY; xTo(px); yTo(py); hit(); });
        on(window, 'scroll', hit);
        on(document.documentElement, 'pointerleave', () => { px = -1; show(null); });
      }
      // 13. Cartes : la photo glisse de quelques pixels dans son cadre.
      root.querySelectorAll<HTMLElement>('.ev-card-link').forEach(card => {
        const photo = card.querySelector('img');
        if (!photo) return;
        const xTo = gsap.quickTo(photo, 'xPercent', { duration: 0.6, ease: 'power3' });
        const yTo = gsap.quickTo(photo, 'yPercent', { duration: 0.6, ease: 'power3' });
        on(card, 'pointermove', ev => {
          const p = ev as PointerEvent;
          const r = card.getBoundingClientRect();
          xTo(((p.clientX - r.left) / r.width - 0.5) * -4);
          yTo(((p.clientY - r.top) / r.height - 0.5) * -4);
        });
        on(card, 'pointerleave', () => { xTo(0); yTo(0); });
      });
    }

    return () => root.classList.remove('is-armed');
  });

  return () => {
    ac.abort();
    splits.forEach(s => s.revert());
    mm.revert();
    ctx.revert();
  };
});
