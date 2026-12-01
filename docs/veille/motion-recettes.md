# Recettes motion pour Hoppy Music

Veille du 2026-12-01. Quatorze recettes prêtes à adapter, écrites pour le site statique (HTML/CSS/JS sans build) avec GSAP 3.15.1 et Lenis 1.3.27. Elles appliquent `docs/directives-ui-motion.md` (easings maison, rythme varié, contenu lisible sans JS) et `.claude/skills/anti-ia/SKILL.md`.

Tout le code de ce fichier a été écrit pour Hoppy à partir de la documentation officielle des outils. Aucun code de démo tiers n'est recopié. Quand une recette s'inspire d'une démo, la source et sa licence sont citées.

## Sources consultées et licences

| Source | Ce qu'on y trouve | Licence vérifiée | Vanilla ? |
|---|---|---|---|
| GSAP, https://gsap.com/licensing/ | Licence « Standard No Charge » (Webflow, depuis le 30/04/2025) : tout GSAP gratuit, plugins compris (SplitText, ScrollTrigger, Flip), usage commercial autorisé. Interdit seulement dans un outil d'animation no-code concurrent de Webflow. | Propriétaire gratuite | Oui |
| Doc GSAP : https://gsap.com/docs/v3/Plugins/SplitText/ , https://gsap.com/docs/v3/Plugins/ScrollTrigger/ , https://gsap.com/docs/v3/Plugins/Flip/ , https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/ | API utilisée ci-dessous (SplitText `mask`, `autoSplit`, `onSplit`, `aria`; `getVelocity()`; `Flip.getState/from`; `matchMedia` avec `reduceMotion`) | Doc | Oui |
| Lenis, https://github.com/darkroomengineering/lenis | Défilement doux, synchro ScrollTrigger documentée dans le README. `respectReducedMotion` vaut `true` par défaut. | MIT | Oui |
| Codrops, https://github.com/codrops | Démos GSAP/CSS : `TextCharacterAnimations` (SplitText), `OnScrollTypographyAnimations`, `ScrollBlurTypography`, `ScrollAnimationsGrid`, `ScrollBasedLayoutAnimations` (ScrollTrigger + Flip), `InlineHoverReveals`, `GridItemHoverEffect`, `RepetitionHoverEffect` | MIT (vérifié repo par repo via l'API GitHub). `ImageRevealHover` et `PageTransitions` n'affichent pas de licence : pattern seulement. | Oui, mais certaines démos passent par npm/build : lire le JS, ne pas importer le projet |
| Bramus (Chrome DevRel), https://scroll-driven-animations.style/ | 15 démos d'animations liées au scroll en CSS pur ou WAAPI (révélation d'image, colonnes à contre-sens, cartes empilées, section horizontale...) | Apache 2.0 (indiqué sur le site) | Oui, CSS pur |
| Chrome for Developers, https://developer.chrome.com/docs/css-ui/scroll-driven-animations | Syntaxe `animation-timeline: view()/scroll()`, `animation-range` | Pas de mention de licence lue sur la page : syntaxe reprise, exemples réécrits | Oui |
| Chrome for Developers, https://developer.chrome.com/docs/web-platform/view-transitions/cross-document | View Transitions entre pages (`@view-transition`, `pagereveal`, `pageswap`, types) | Idem, réécrit | Oui |
| uiverse, https://github.com/uiverse-io/galaxy | Milliers de boutons, loaders, toggles en HTML/CSS | MIT (attribution appréciée, pas obligatoire) | Oui. Mais la plupart des éléments ont le look « template » (néon, glassmorphism) : à éviter pour Hoppy, sauf comme base technique d'un toggle ou d'un loader. |
| Motion, https://github.com/motiondivision/motion | Librairie d'animation « React and JavaScript » | MIT | Oui, mais doublon de GSAP : non retenue |
| Awwwards, https://www.awwwards.com/websites/music-sound/ | Galerie de sites musique (Paaspop, Le Borrel, labels...) | Inspiration uniquement | - |
| Google DESIGN.md, https://github.com/google-labs-code/design.md | Spécification du format DESIGN.md | Apache 2.0 | - |
| VoltAgent awesome-design-md, https://github.com/VoltAgent/awesome-design-md | Collection de DESIGN.md (4 copiés dans ce dossier) | MIT | - |

---

## 0. Socle commun (à faire une fois)

**Chargement** (fin de `<body>`, uniquement sur les pages qui animent) :

```html
<script>document.documentElement.classList.add('js')</script> <!-- dans le <head> -->

<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/lenis@1.3.27/dist/lenis.css">
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/ScrollTrigger.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/SplitText.min.js"></script>
<!-- Flip seulement sur les pages galerie -->
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/Flip.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/lenis@1.3.27/dist/lenis.min.js"></script>
<script defer src="/assets/js/motion.js"></script>
```

Ajouter à chaque `<script>`/`<link>` CDN un attribut `integrity="sha384-..."` et `crossorigin="anonymous"` (hash fourni par jsDelivr sur la page du paquet, ou `openssl dgst -sha384 -binary fichier | openssl base64 -A`). Les versions étant épinglées, le hash ne change pas.

**`assets/js/motion.js`** :

```js
(() => {
  // CDN indisponible : on ne cache rien, le site reste lisible.
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  if (window.Flip) gsap.registerPlugin(Flip);

  // Les états initiaux "cachés" du CSS ne s'appliquent qu'à partir d'ici.
  document.documentElement.classList.add('motion-ready');

  // Easings maison : attaque expo out, sortie expo in.
  gsap.defaults({ ease: 'expo.out', duration: 0.9 });

  // Lenis (code du README, MIT). Il se coupe tout seul si reduced motion.
  if (window.Lenis) {
    const lenis = new Lenis();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const mm = gsap.matchMedia();
  const MOTION = '(prefers-reduced-motion: no-preference)';
  const FINE = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

  // ... recettes ci-dessous, chacune dans mm.add(MOTION, ...) ou mm.add(FINE, ...)
})();
```

`gsap.matchMedia()` annule automatiquement les animations quand la condition change (ex. l'utilisateur active « réduire les animations » pendant la visite). Pour les écouteurs d'événements, utiliser un `AbortController` et renvoyer `() => ac.abort()`.

**CSS des états initiaux** : toujours sous `.motion-ready` et sous `no-preference`, sinon un visiteur sans JS ou avec reduced motion ne voit rien.

```css
@media (prefers-reduced-motion: no-preference) {
  .motion-ready [data-reveal-img] { clip-path: inset(100% 0 0 0); }
}
```

---

## 1. Titres qui montent derrière un masque

- **Intention UX** : donner une attaque nette aux titres en Reem Kufi capitales, comme un coup de caisse claire. Le titre se lit ligne par ligne.
- **Où** : titres de section (`.festival-header h2`, « Les Sessions », « Histoire »), titre des pages d'événement. Pas sur tous les `h2` d'une même page : deux ou trois par page suffisent.
- **Code** (`<h2 data-split>Le festival</h2>`) :

```js
mm.add(MOTION, () => {
  document.querySelectorAll('[data-split]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',      // chaque ligne dans un conteneur overflow:hidden
      autoSplit: true,    // re-découpe après chargement de Reem Kufi et au resize
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 110,
          duration: 1,
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        });
      },
    });
  });
});
```

Variante hero (lettre par lettre) : `type: 'chars', mask: 'chars'`, `stagger: 0.03`, durée 0.8. À réserver au seul titre du hero.

- **Reduced motion** : rien à écrire, `mm.add(MOTION)` ne s'exécute pas, le titre est affiché tel quel.
- **Accessibilité** : laisser `aria: 'auto'` (défaut) : SplitText pose un `aria-label` sur le titre et masque les morceaux aux lecteurs d'écran.
- **Coût perf** : faible. Transformations seulement. Attention au CLS : le découpage se fait après `fonts.ready` grâce à `autoSplit`, pas de saut de mise en page.
- **Source** : API SplitText (doc GSAP). Inspiration : Codrops `TextCharacterAnimations` (MIT), `OnScrollTypographyAnimations` (MIT).

---

## 2. Hero : photo en parallax lent, titre qui s'efface

- **Intention UX** : entrer dans la salle. La photo (vraie photo d'une édition, pas l'affiche) bouge moins vite que la page, le titre se retire en premier.
- **Où** : `.hero` de l'accueil et des pages d'événement.
- **HTML/CSS** :

```html
<section class="hero">
  <div class="hero-media"><img src="..." alt="Le Plat Band sur scène, Session Jazz" fetchpriority="high"></div>
  <h1 class="hero-title" data-split>Hoppy Music</h1>
</section>
```

```css
.hero { position: relative; height: 100svh; overflow: hidden; }
.hero-media { position: absolute; inset: 0; }
.hero-media img { width: 100%; height: 115%; object-fit: cover; will-change: transform; }
```

- **Code** :

```js
mm.add(MOTION, () => {
  gsap.timeline({
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    defaults: { ease: 'none' },
  })
    .to('.hero-media img', { yPercent: -10, scale: 1.06 }, 0)
    .to('.hero-title', { yPercent: -40, opacity: 0 }, 0);
});
```

- **Reduced motion** : photo fixe, titre fixe (le bloc ne s'exécute pas).
- **Coût perf** : faible à moyen. Ne jamais partir de `opacity: 0` sur l'image du hero : c'est souvent l'élément LCP. On anime seulement après le premier rendu, au scroll.
- **Source** : ScrollTrigger `scrub` (doc GSAP). Pattern vu sur Paaspop et Jazz à la Villette (voir `references-sites.md`).

---

## 3. Révélation de photo par masque + léger dézoom

- **Intention UX** : les photos s'ouvrent comme un rideau de scène, de bas en haut, et la photo se « pose » (dézoom de 1.15 à 1).
- **Où** : photos des cartes Sessions, galerie d'une édition, photo de l'équipe. Pas sur les petites vignettes de l'agenda.
- **Code GSAP** (`<figure data-reveal-img><img ...></figure>`, CSS initial du socle) :

```js
mm.add(MOTION, () => {
  ScrollTrigger.batch('[data-reveal-img]', {
    start: 'top 85%',
    once: true,
    onEnter: (batch) => {
      // fromTo avec 4 valeurs explicites : GSAP interpole proprement les deux chaînes.
      gsap.fromTo(batch,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, stagger: 0.12 });
      gsap.from(batch.map((f) => f.querySelector('img')), { scale: 1.15, duration: 1.4, stagger: 0.12 });
    },
  });
});
```

- **Variante CSS pure** (amélioration progressive, sans GSAP, inspirée de la démo « Image Reveal Effects » de Bramus) :

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal-css {
      animation: reveal-img linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 80%;
    }
  }
}
@keyframes reveal-img {
  from { clip-path: inset(100% 0 0 0); }
  to   { clip-path: inset(0 0 0 0); }
}
```

Déclarer `animation-timeline` après le raccourci `animation` (le raccourci le réinitialise).

- **Reduced motion** : photos visibles d'emblée (l'état caché est sous `no-preference`).
- **Coût perf** : faible. `clip-path` en `inset()` est bien accéléré ; éviter les `polygon()` complexes sur 30 images.
- **Source** : ScrollTrigger.batch (doc GSAP) ; https://scroll-driven-animations.style/ (Apache 2.0) ; Codrops `ScrollAnimationsGrid` (MIT) pour d'autres variantes.

---

## 4. Le mot « Session » écrit au marqueur

- **Intention UX** : le seul geste « à la main » du site. Le mot en Permanent Marker se trace de gauche à droite, un peu irrégulier, comme sur un tableau de bar.
- **Où** : `.session-word` dans les titres et cartes Sessions. Une fois par écran au maximum.
- **Code** :

```js
mm.add(MOTION, () => {
  gsap.utils.toArray('.session-word').forEach((el) => {
    gsap.fromTo(el,
      { clipPath: 'inset(-10% 100% -10% -5%)', rotate: -2 },
      { clipPath: 'inset(-10% -5% -10% -5%)', rotate: 0, duration: 0.7, ease: 'steps(9)',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  });
});
```

Les marges négatives du `inset` évitent de couper les débords de la police. `steps(9)` donne l'à-coup du feutre ; essayer aussi `power2.inOut` si c'est trop saccadé.

- **Reduced motion** : mot affiché directement.
- **Coût perf** : négligeable.
- **Source** : création Hoppy (clip-path + easing en marches).

---

## 5. Bandeau défilant des noms d'artistes, accéléré par le scroll

- **Intention UX** : faire défiler la programmation d'une édition comme un générique ; quand on scrolle vite, le bandeau s'emballe puis revient à son rythme ; il change de sens si on remonte.
- **Où** : sous le hero du festival, ou entre deux sections de la page d'une édition passée. Uniquement avec des noms réellement programmés (`data/`).
- **HTML/CSS** :

```html
<div class="marquee" role="region" aria-label="Artistes de l'édition">
  <button class="marquee-pause" type="button" aria-pressed="false">Pause</button>
  <ul class="marquee-track">
    <li>Le Plat Band</li><li>...</li>
    <!-- copie de la liste pour la boucle, cachée aux lecteurs d'écran -->
    <li aria-hidden="true">Le Plat Band</li><li aria-hidden="true">...</li>
  </ul>
</div>
```

```css
.marquee { overflow: hidden; }
.marquee-track { display: flex; gap: 4rem; width: max-content; margin: 0; padding: 0; list-style: none;
  font: 700 clamp(2.5rem, 7vw, 6rem)/1 'Reem Kufi', sans-serif; text-transform: uppercase;
  animation: marquee 40s linear infinite; }
.marquee.is-paused .marquee-track { animation-play-state: paused; }
@keyframes marquee { to { transform: translateX(-50%); } }
@media (prefers-reduced-motion: reduce) {
  .marquee-track { animation: none; flex-wrap: wrap; width: auto; }
  .marquee-track [aria-hidden="true"] { display: none; }
}
```

- **Code** (vitesse liée au scroll via l'animation CSS existante) :

```js
mm.add(MOTION, () => {
  const marquee = document.querySelector('.marquee');
  if (!marquee) return;
  const anim = marquee.querySelector('.marquee-track').getAnimations()[0];
  const ac = new AbortController();
  marquee.querySelector('.marquee-pause').addEventListener('click', (e) => {
    const paused = marquee.classList.toggle('is-paused');
    e.currentTarget.setAttribute('aria-pressed', paused);
  }, { signal: ac.signal });

  ScrollTrigger.create({
    trigger: marquee, start: 'top bottom', end: 'bottom top',
    onUpdate(self) {
      const boost = Math.min(Math.abs(self.getVelocity()) / 500, 4);
      anim.playbackRate = self.direction * (1 + boost);
      gsap.to(anim, { playbackRate: self.direction, duration: 0.8, ease: 'power2.out', overwrite: true });
    },
  });
  return () => ac.abort();
});
```

- **Reduced motion** : liste statique sur plusieurs lignes, doublons masqués.
- **Accessibilité** : bouton pause obligatoire (WCAG 2.2.2, mouvement de plus de 5 s).
- **Coût perf** : faible (une seule animation CSS en `transform`).
- **Source** : `getVelocity()` (doc ScrollTrigger). Pattern vu sur Warp (bandeau d'infos). Code Hoppy.

---

## 6. Agenda : lignes qui tombent sèches, date en premier

- **Intention UX** : l'agenda est une liste à consulter vite. Pas de fondu mou : les lignes arrivent courtes et sèches, la date avant le reste.
- **Où** : page `agenda/`, bloc « Prochaines dates ».
- **Code** (`<li class="agenda-row"><time class="agenda-date" datetime="AAAA-MM-JJ">sam. JJ mois</time><span class="agenda-title">...</span></li>`) :

```js
mm.add(MOTION, () => {
  ScrollTrigger.batch('.agenda-row', {
    start: 'top 90%',
    once: true,
    onEnter: (rows) => {
      const tl = gsap.timeline();
      tl.from(rows.map((r) => r.querySelector('.agenda-date')),
              { yPercent: 100, duration: 0.35, ease: 'power4.out', stagger: 0.04 })
        .from(rows.map((r) => r.querySelector('.agenda-title')),
              { opacity: 0, x: -12, duration: 0.45, stagger: 0.04 }, '<0.1');
    },
  });
});
```

Mettre `.agenda-date` dans un parent `overflow: hidden` pour l'effet de chute derrière un masque.

- **Reduced motion** : liste statique.
- **Lien avec les états temporels** : les badges « Ce soir », « Complet », « Annulé » (déjà calculés par le site) ne s'animent pas ; ils doivent se lire immédiatement.
- **Coût perf** : faible.
- **Source** : ScrollTrigger.batch (doc GSAP). Formats de date vus chez Banlieues Bleues, La Cigale, Le Trabendo.

---

## 7. Photo qui suit le pointeur au survol d'une ligne (et variante « Voir »)

- **Intention UX** : l'agenda et la liste des artistes restent sobres (texte), mais survoler une ligne fait apparaître la photo de l'artiste ou de l'édition près du pointeur.
- **Où** : agenda desktop, liste des éditions passées, lineup. Jamais sur mobile.
- **Code** (`<li class="agenda-row" data-photo="/assets/images/events/.../thumb.webp">` + `<div class="pointer-photo" aria-hidden="true"><img alt=""></div>`) :

```css
.pointer-photo { position: fixed; left: 0; top: 0; width: 18rem; aspect-ratio: 4/5;
  pointer-events: none; z-index: 20; visibility: hidden; }
.pointer-photo img { width: 100%; height: 100%; object-fit: cover; }
```

```js
mm.add(FINE, () => {
  const box = document.querySelector('.pointer-photo');
  if (!box) return;
  const img = box.querySelector('img');
  const ac = new AbortController();
  gsap.set(box, { xPercent: -50, yPercent: -50, scale: 0.85 });
  const xTo = gsap.quickTo(box, 'x', { duration: 0.5, ease: 'power3' });
  const yTo = gsap.quickTo(box, 'y', { duration: 0.5, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { signal: ac.signal });

  document.querySelectorAll('[data-photo]').forEach((row) => {
    row.addEventListener('pointerenter', () => {
      img.src = row.dataset.photo;
      gsap.to(box, { autoAlpha: 1, scale: 1, duration: 0.4 });
    }, { signal: ac.signal });
    row.addEventListener('pointerleave', () => {
      gsap.to(box, { autoAlpha: 0, scale: 0.85, duration: 0.25, ease: 'expo.in' });
    }, { signal: ac.signal });
  });
  return () => ac.abort();
});
```

**Variante libellé « Voir »** sur les galeries : même mécanique, avec un `<div class="cursor-label" aria-hidden="true">Voir</div>` (Quattrocento Sans, capitales espacées, sans fond coloré) qui apparaît au `pointerenter` de `.gallery`. Le curseur système reste visible.

- **Reduced motion / tactile** : rien ne s'exécute ; la ligne reste un lien normal.
- **Coût perf** : faible si les vignettes sont petites (WebP 400 px). Précharger au survol, pas au chargement.
- **Source** : `gsap.quickTo` (doc GSAP). Pattern proche de Codrops `ImageRevealHover` (pas de licence affichée : idée seulement, code réécrit) et `InlineHoverReveals` (MIT).

---

## 8. Galerie : la vignette s'agrandit en plein écran (FLIP)

- **Intention UX** : ouvrir une photo sans perdre le fil ; la vignette grandit jusqu'à la lightbox au lieu d'apparaître d'un coup.
- **Où** : galeries photo des éditions et des Sessions.
- **Code** (`<a class="gallery-item" href="grande.webp"><img src="vignette.webp" alt="..."></a>` + `<dialog class="lightbox"><img alt=""><button>Fermer</button></dialog>`) :

```js
const lightbox = document.querySelector('.lightbox');
const big = lightbox?.querySelector('img');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('.gallery-item').forEach((link) => {
  link.addEventListener('click', async (e) => {
    e.preventDefault();
    const thumb = link.querySelector('img');
    big.src = link.href;
    big.alt = thumb.alt;
    await big.decode().catch(() => {});
    if (reduce.matches || !window.Flip) { lightbox.showModal(); return; }
    thumb.dataset.flipId = big.dataset.flipId = 'photo';
    const state = Flip.getState(thumb);
    lightbox.showModal();
    Flip.from(state, { targets: big, duration: 0.7, ease: 'expo.out', scale: true });
  });
});
lightbox?.querySelector('button').addEventListener('click', () => lightbox.close());
```

`Flip.from` relie la vignette et la grande image grâce au même `data-flip-id`. `<dialog>` gère le focus et la touche Échap.

- **Reduced motion** : la lightbox s'ouvre sans transition.
- **Coût perf** : moyen (une grande image à décoder) ; servir une taille adaptée à l'écran.
- **Source** : doc Flip (GSAP). Inspiration : Codrops `ScrollBasedLayoutAnimations` (MIT, ScrollTrigger + Flip).

---

## 9. Colonnes de photos à contre-sens

- **Intention UX** : montrer beaucoup de photos d'une édition sans grille plate. Les colonnes paires montent, les impaires descendent : on sent la foule bouger.
- **Où** : page d'une édition passée, section « Histoire ». Desktop seulement.
- **Code** (`<div class="photo-cols"><div class="photo-col">...</div> x3 ou x4</div>`) :

```js
mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
  gsap.utils.toArray('.photo-col').forEach((col, i) => {
    const up = i % 2 === 0;
    gsap.fromTo(col, { yPercent: up ? 6 : -6 }, {
      yPercent: up ? -6 : 6, ease: 'none',
      scrollTrigger: { trigger: '.photo-cols', start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
});
```

Décaler aussi les colonnes au repos (`margin-top` différent par colonne) pour casser l'alignement, comme la grille d'artistes de Paaspop.

- **Reduced motion / mobile** : grille fixe à 2 colonnes.
- **Coût perf** : moyen (beaucoup d'images) : `loading="lazy"`, tailles adaptées, `will-change` seulement sur `.photo-col`.
- **Source** : démo « Reverse-Scrolling Columns » de https://scroll-driven-animations.style/ (Apache 2.0, existe aussi en CSS pur) ; doc ScrollTrigger.

---

## 10. Compte à rebours à rouleaux

- **Intention UX** : « J-12 » avant la prochaine Session ; les chiffres roulent une fois puis s'arrêtent. Apparition sèche, pas de compteur qui tourne en boucle.
- **Où** : bloc « Prochaine date » de l'accueil. Uniquement des nombres réels calculés depuis `data/` (jours restants, numéro d'édition). Jamais de chiffres de fréquentation inventés.
- **Code** :

```html
<p class="countdown">J-<span class="roll" data-value="12">12</span></p>
```

```css
.roll-digit { display: inline-block; height: 1em; line-height: 1; overflow: hidden; vertical-align: bottom; }
.roll-digit > span { display: block; transition: transform 1.2s cubic-bezier(0.16, 1, 0.3, 1); }
.roll.is-in .roll-digit > span { transform: translateY(calc(var(--d) * -1em)); }
```

```js
mm.add(MOTION, () => {
  document.querySelectorAll('.roll').forEach((el) => {
    const value = el.dataset.value;
    el.setAttribute('aria-label', value);
    el.innerHTML = [...value].map((d) =>
      `<span class="roll-digit" aria-hidden="true"><span style="--d:${d}">${[...'0123456789'].join('<br>')}</span></span>`
    ).join('');
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => el.classList.add('is-in') });
  });
});
```

- **Reduced motion** : le nombre reste tel qu'écrit dans le HTML.
- **Coût perf** : négligeable.
- **Source** : création Hoppy (CSS transform).

---

## 11. Transition entre pages (View Transitions) et carte qui devient hero

- **Intention UX** : jamais de flash blanc. Cliquer sur une carte d'événement agrandit sa photo jusqu'au hero de la page de l'événement.
- **Où** : tout le site (CSS commun). Détails dans `docs/directives-ui-motion.md` § 2.
- **Code CSS** (dans les deux pages) :

```css
@view-transition { navigation: auto; }

::view-transition-old(root) { animation: 350ms cubic-bezier(0.7, 0, 0.84, 0) both hm-out; }
::view-transition-new(root) { animation: 650ms cubic-bezier(0.16, 1, 0.3, 1) both hm-in; }
@keyframes hm-out { to { opacity: 0; transform: scale(0.96); } }
@keyframes hm-in  { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0); } }

@media (prefers-reduced-motion: reduce) {
  ::view-transition-old(root) { animation: 150ms ease both hm-fade-out; }
  ::view-transition-new(root) { animation: 150ms ease both hm-fade-in; }
  ::view-transition-group(*) { animation-duration: 0s; }
}
@keyframes hm-fade-out { to { opacity: 0; } }
@keyframes hm-fade-in  { from { opacity: 0; } }
```

**Élément partagé** : sur la carte, `<img style="view-transition-name: event-session-jazz">` ; sur la page de l'événement, la photo du hero porte le même nom. Un nom ne doit apparaître qu'une fois par page.

**Type de transition** (facultatif, page d'arrivée) :

```js
window.addEventListener('pagereveal', (e) => {
  if (!e.viewTransition) return;
  const from = navigation.activation?.from?.url || '';
  e.viewTransition.types.add(from.includes('/agenda') ? 'to-detail' : 'default');
});
```

- **Support** (d'après la doc Chrome) : Chrome/Edge 126, Safari 18.2, Firefox 162. Ailleurs, navigation classique (prévoir le rideau de repli décrit dans les directives).
- **Coût perf** : faible ; à combiner avec les `speculationrules` pour un affichage immédiat.
- **Source** : https://developer.chrome.com/docs/web-platform/view-transitions/cross-document (exemples réécrits).

---

## 12. Texte de l'asso qui s'allume mot à mot

- **Intention UX** : un seul texte par page (le texte de l'asso, ou l'intro d'une édition) se lit au rythme du scroll : les mots passent de gris à blanc.
- **Où** : `.histoire-section`, intro de la page Festival. Jamais sur des infos pratiques (adresse, horaires) qui doivent être lisibles d'un coup.
- **Code** (`<p data-scrub-words>...</p>`) :

```js
mm.add(MOTION, () => {
  document.querySelectorAll('[data-scrub-words]').forEach((el) => {
    SplitText.create(el, {
      type: 'words',
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self.words, { opacity: 0.25 }, {
          opacity: 1, ease: 'none', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 55%', scrub: true },
        });
      },
    });
  });
});
```

- **Reduced motion** : texte blanc normal.
- **Accessibilité** : l'état final est pleinement lisible ; le gris de départ (25 %) est transitoire.
- **Coût perf** : faible pour un paragraphe ; ne pas appliquer à une page entière.
- **Source** : Codrops `ScrollBlurTypography` (MIT, version floue) et `OnScrollTypographyAnimations` (MIT). Code Hoppy.

---

## 13. Carte Session : la photo bouge légèrement dans son cadre

- **Intention UX** : la carte réagit au pointeur sans ombre portée ni inclinaison 3D gadget : seule la photo glisse de quelques pixels dans son cadre.
- **Où** : `.session-card`, cartes des éditions passées. Desktop seulement.
- **Code** :

```js
mm.add(FINE, () => {
  const ac = new AbortController();
  document.querySelectorAll('.session-card').forEach((card) => {
    const img = card.querySelector('img');
    if (!img) return;
    gsap.set(img, { scale: 1.08 });
    const xTo = gsap.quickTo(img, 'xPercent', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(img, 'yPercent', { duration: 0.6, ease: 'power3' });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      xTo(((e.clientX - r.left) / r.width - 0.5) * -4);
      yTo(((e.clientY - r.top) / r.height - 0.5) * -4);
    }, { signal: ac.signal });
    card.addEventListener('pointerleave', () => { xTo(0); yTo(0); }, { signal: ac.signal });
  });
  return () => ac.abort();
});
```

Le conteneur de l'image doit avoir `overflow: hidden`.

- **Reduced motion / tactile** : carte statique.
- **Coût perf** : faible (`quickTo`, transform).
- **Source** : `gsap.quickTo` (doc GSAP). Inspiration : Codrops `GridItemHoverEffect` (MIT).

---

## 14. Teinte de section tirée de la photo

- **Intention UX** : respecter la règle « pas de couleur d'accent, la couleur vient des photos ». Le fond d'un bloc d'événement prend, très assombrie, la teinte moyenne de sa photo, et glisse doucement quand on passe d'un événement à l'autre.
- **Où** : bloc « À la une », pages d'événement, onglets d'éditions.
- **Code** : calculer la teinte une fois, au moment de publier l'événement (champ `teinte` dans `data/photos.json`), plutôt qu'à chaque visite. Version navigateur si besoin (images du même domaine uniquement) :

```js
function teinte(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, 8, 8);
  const d = ctx.getImageData(0, 0, 8, 8).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  return `rgb(${(r / n) | 0} ${(g / n) | 0} ${(b / n) | 0})`;
}
```

```css
.event-block {
  background: color-mix(in oklab, var(--teinte, #181617) 18%, #181617);
  transition: background-color 0.8s cubic-bezier(0.16, 1, 0.3, 1);
}
```

Garder la proportion faible (15 à 20 %) pour que le texte `#FBFCFB` reste lisible (vérifier le contraste).

- **Reduced motion** : `transition: none` ; la teinte reste.
- **Coût perf** : nul si la teinte est précalculée.
- **Source** : pattern vu chez La Cigale (panneau coloré assorti au visuel de l'événement). Code Hoppy.

---

## Ce qu'on évite (rappel anti-IA)

- Le même fondu de bas en haut sur tous les blocs, avec le même délai.
- Curseur custom qui remplace le curseur système, rond qui grossit partout.
- Lasers, néons, particules ajoutées à chaque section (le logo en particules Three.js de l'accueil suffit).
- Boutons et loaders uiverse « tels quels » : la plupart ont un look de template.
- Carrousels automatiques en hero.
- Animations qui retardent l'affichage du contenu : rien de caché si le JS ou le CDN manque.
