// Motion de l'accueil (docs/directives-ui-motion.md, docs/veille/motion-recettes.md).
// Tout passe par gsap.matchMedia : « réduire les animations » coupe les déplacements,
// et le nettoyage de onPage annule tout avant le changement de page.
import { onPage } from '../../scripts/lifecycle';
import { gsap, ScrollTrigger, SplitText, onceInView, onceBatch, splitAria, arrivalLag, arrivalInstant } from '../../scripts/motion';

const MOTION = '(prefers-reduced-motion: no-preference)';
const FINE = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const WIDE = '(min-width: 1025px) and (prefers-reduced-motion: no-preference)';
const SLIDE_MS = 6500;

// --- Hero : entrée orchestrée, séquence de photos, parallax --------------------------------
onPage('[data-hero]', hero => {
  const mm = gsap.matchMedia();
  const title = hero.querySelector<HTMLElement>('[data-hero-split]');
  const media = hero.querySelector<HTMLElement>('[data-hero-media]');
  const inner = hero.querySelector<HTMLElement>('[data-hero-inner]');
  const slides = Array.from(hero.querySelectorAll<HTMLElement>('[data-slide]'));
  const caption = hero.querySelector<HTMLElement>('[data-hero-caption]');
  const count = hero.querySelector<HTMLElement>('[data-hero-count]');
  const pause = hero.querySelector<HTMLButtonElement>('[data-hero-pause]');

  const reveal = () => {
    title?.classList.add('is-split');
    hero.classList.add('is-in');
  };

  mm.add(MOTION, () => {
    const ac = new AbortController();
    let timer = 0;
    let current = 0;
    let z = 1;
    let paused = false;
    let onScreen = true;
    let disposed = false;

    // 1. Entrée : la photo se pose, le titre monte ligne par ligne derrière un masque.
    // Depuis une autre page, l'entrée attend que la page soit découverte ; au retour par
    // l'historique, elle est déjà jouée (motion.ts, arrivée).
    const lag = arrivalLag();
    const instant = arrivalInstant();
    const firstImg = slides[0]?.querySelector('img');
    if (firstImg) {
      const zoom = gsap.fromTo(firstImg, { scale: 1.14 }, { scale: 1.04, duration: 2.6, ease: 'expo.out', delay: lag });
      if (instant) zoom.progress(1);
    }
    let split: SplitText | null = null;
    if (title) {
      split = SplitText.create(title, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        aria: splitAria(title),
        autoSplit: true,
        onSplit(self) {
          title.classList.add('is-split');
          const tween = gsap.fromTo(self.lines, { yPercent: 115 }, { yPercent: 0, duration: 1.15, stagger: 0.09, delay: 0.25 + lag, ease: 'expo.out' });
          return instant ? tween.progress(1) : tween;
        },
      });
    }
    const showRest = window.setTimeout(() => hero.classList.add('is-in'), instant ? 0 : 750 + lag * 1000);

    // 2. Séquence de photos : fondu lent + dézoom continu, légende qui change derrière un masque.
    const go = async (n: number) => {
      const prev = slides[current];
      current = (n + slides.length) % slides.length;
      const cur = slides[current];
      const img = cur.querySelector('img');
      if (img && !img.complete) await img.decode().catch(() => {});
      if (disposed) return;
      gsap.set(cur, { zIndex: ++z, opacity: 0 });
      cur.classList.add('is-on');
      cur.removeAttribute('aria-hidden');
      prev.setAttribute('aria-hidden', 'true');
      gsap.to(cur, {
        opacity: 1, duration: 1.8, ease: 'power2.inOut',
        onComplete: () => { prev.classList.remove('is-on'); gsap.set(prev, { opacity: 0 }); },
      });
      if (img) gsap.fromTo(img, { scale: 1.12 }, { scale: 1, duration: SLIDE_MS / 1000 + 2, ease: 'none' });
      if (count) count.textContent = String(current + 1);
      if (caption) {
        gsap.to(caption, {
          yPercent: -110, duration: 0.35, ease: 'expo.in',
          onComplete: () => {
            caption.textContent = cur.dataset.caption || '';
            gsap.fromTo(caption, { yPercent: 110 }, { yPercent: 0, duration: 0.7, ease: 'expo.out' });
          },
        });
      }
    };
    const schedule = () => {
      window.clearTimeout(timer);
      if (disposed || paused || !onScreen || document.hidden || slides.length < 2) return;
      timer = window.setTimeout(async () => { await go(current + 1); schedule(); }, SLIDE_MS);
    };
    if (pause && slides.length > 1) {
      pause.hidden = false;
      pause.addEventListener('click', () => {
        paused = !paused;
        pause.toggleAttribute('data-paused', paused);
        const label = pause.querySelector('[data-label]');
        if (label) label.textContent = paused ? 'Lecture' : 'Pause';
        schedule();
      }, { signal: ac.signal });
    }
    const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; schedule(); });
    io.observe(hero);
    document.addEventListener('visibilitychange', schedule, { signal: ac.signal });
    schedule();

    // 3. Parallax : la photo descend moins vite que la page, le texte s'en va le premier.
    const tl = gsap.timeline({
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
      defaults: { ease: 'none' },
    });
    if (media) tl.to(media, { yPercent: 22 }, 0);
    if (inner) tl.to(inner, { yPercent: -30, opacity: 0.15 }, 0);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      window.clearTimeout(showRest);
      io.disconnect();
      ac.abort();
      split?.revert();
      if (pause) pause.hidden = true;
    };
  });

  mm.add('(prefers-reduced-motion: reduce)', reveal);
  return () => mm.revert();
});

// --- Reste de la page ------------------------------------------------------------------
onPage('.home-main', root => {
  const mm = gsap.matchMedia();

  mm.add(MOTION, () => {
    root.classList.add('hm-motion');
    const ac = new AbortController();
    const splits: SplitText[] = [];

    // Titres de section : lignes derrière un masque (attaque sèche).
    root.querySelectorAll<HTMLElement>('[data-split]').forEach(el => {
      let played = false;
      let tween: gsap.core.Tween | undefined;
      splits.push(SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        aria: splitAria(el),
        autoSplit: true,
        onSplit: self => {
          // Masqué en CSS (home.css) jusqu'au découpage : les lignes partent cachées dans le même rendu.
          el.classList.add('is-split');
          tween = gsap.fromTo(self.lines, { yPercent: 115 }, { yPercent: 0, duration: 1, stagger: 0.08, paused: !played });
          return tween;
        },
      }));
      onceInView(el, () => { played = true; tween?.play(); }, 'top 85%');
    });

    // Le mot « Session » tracé au marqueur, une fois.
    root.querySelectorAll<HTMLElement>('[data-draw]').forEach(el => {
      const tween = gsap.fromTo(el,
        { clipPath: 'inset(-20% 100% -20% -5%)', rotate: -3 },
        { clipPath: 'inset(-20% -5% -20% -5%)', rotate: 0, duration: 0.8, ease: 'steps(10)', delay: 0.5, paused: true });
      onceInView(el, () => tween.play(), 'top 85%');
    });

    // Mur de visages : les photos s'ouvrent de bas en haut, par petits groupes.
    onceBatch(root.querySelectorAll('.hm-face'), batch => batch.forEach((el, i) => {
      (el as HTMLElement).style.setProperty('--d', `${i * 0.07}s`);
      el.classList.add('is-in');
    }), 'top 92%');

    // Phrase de la bannière : les mots s'allument au rythme du défilement.
    root.querySelectorAll<HTMLElement>('[data-scrub-words] p').forEach(el => {
      // aria « none » (pas d'aria-label sur un <p>) ; départ à 0.5 pour garder le contraste.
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

    // Année annoncée : les chiffres roulent une fois.
    root.querySelectorAll<HTMLElement>('[data-roll]').forEach(el => {
      const value = el.dataset.roll || '';
      if (!/^\d+$/.test(value)) return;
      el.setAttribute('aria-label', value);
      el.innerHTML = [...value].map((digit, i) =>
        `<span class="hm-roll" aria-hidden="true"><span style="--n:${digit};--i:${i}">${'0123456789'.split('').join('<br>')}</span></span>`).join('');
      onceInView(el, () => el.classList.add('is-rolled'), 'top 90%');
      ac.signal.addEventListener('abort', () => { el.textContent = value; el.classList.remove('is-rolled'); });
    });

    // Bandeau d'artistes : vitesse et sens suivent le défilement ; le survol ralentit
    // progressivement (sans arrêt net), la sortie rend la vitesse normale.
    const marquee = root.querySelector<HTMLElement>('[data-marquee]');
    if (marquee) {
      const anims = Array.from(marquee.querySelectorAll<HTMLElement>('.hm-marquee-track'))
        .flatMap(t => t.getAnimations());
      const scroll = { rate: 1 };
      const hover = { rate: 1 };
      const apply = () => anims.forEach(a => { a.playbackRate = scroll.rate * hover.rate; });
      ScrollTrigger.create({
        trigger: marquee, start: 'top bottom', end: 'bottom top',
        onUpdate(self) {
          const boost = Math.min(Math.abs(self.getVelocity()) / 400, 5);
          scroll.rate = self.direction * (1 + boost);
          apply();
          gsap.to(scroll, { rate: self.direction, duration: 1, ease: 'power2.out', overwrite: true, onUpdate: apply });
        },
      });
      marquee.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') gsap.to(hover, { rate: 0.2, duration: 0.8, ease: 'power2.out', overwrite: true, onUpdate: apply });
      }, { signal: ac.signal });
      marquee.addEventListener('pointerleave', () => {
        gsap.to(hover, { rate: 1, duration: 0.8, ease: 'power2.inOut', overwrite: true, onUpdate: apply });
      }, { signal: ac.signal });
      ac.signal.addEventListener('abort', () => {
        anims.forEach(a => { a.playbackRate = 1; });
      });
    }

    return () => {
      ac.abort();
      splits.forEach(s => s.revert());
      root.classList.remove('hm-motion');
    };
  });

  // Colonnes de visages à contre-sens (grand écran).
  mm.add(WIDE, () => {
    root.querySelectorAll<HTMLElement>('[data-wall-col]').forEach((col, i) => {
      const up = i % 2 === 0;
      gsap.fromTo(col, { yPercent: up ? 6 : -6 }, {
        yPercent: up ? -6 : 6, ease: 'none',
        scrollTrigger: { trigger: col.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
  });

  // Cartes : la photo glisse de quelques pixels sous le pointeur (souris uniquement).
  mm.add(FINE, () => {
    const ac = new AbortController();
    root.querySelectorAll<HTMLElement>('.hm-scard-photo, .hm-edition-photo, .hm-last-photo, .hm-next-photo').forEach(frame => {
      const img = frame.querySelector('img');
      if (!img) return;
      // Léger zoom (propriété CSS « scale », indépendante du dézoom de la révélation) le temps du
      // survol seulement : au repos la photo est à sa taille, comme dans la transition de page
      // qui la fait passer en hero (ou l'y ramène), sans saut d'échelle au chargement.
      const z = { v: 1, to: 1 };
      ac.signal.addEventListener('abort', () => { gsap.killTweensOf(z); img.style.scale = ''; gsap.set(img, { xPercent: 0, yPercent: 0 }); });
      const zoom = (to: number) => {
        if (z.to === to) return;
        z.to = to;
        gsap.to(z, { v: to, duration: 0.6, ease: 'power3', overwrite: true, onUpdate: () => { img.style.scale = String(z.v); } });
      };
      const xTo = gsap.quickTo(img, 'xPercent', { duration: 0.6, ease: 'power3' });
      const yTo = gsap.quickTo(img, 'yPercent', { duration: 0.6, ease: 'power3' });
      const card = frame.closest<HTMLElement>('[data-vt-card]') || frame;
      card.addEventListener('pointermove', e => {
        const r = frame.getBoundingClientRect();
        zoom(1.08);
        xTo(((e.clientX - r.left) / r.width - 0.5) * -4);
        yTo(((e.clientY - r.top) / r.height - 0.5) * -4);
      }, { signal: ac.signal });
      card.addEventListener('pointerleave', () => { zoom(1); xTo(0); yTo(0); }, { signal: ac.signal });
    });
    return () => ac.abort();
  });

  return () => mm.revert();
});
