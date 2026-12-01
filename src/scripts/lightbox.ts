// Lightbox accessible (<dialog> natif : focus piégé, Échap, retour du focus).
// Ouverture par délégation sur tout lien [data-lightbox="<groupe>"] (composant Gallery,
// PosterThumb…) : le lien pointe vers l'image, il fonctionne donc aussi sans JS.
// La photo s'agrandit depuis sa vignette (FLIP, recadrage compris) et y retourne à la
// fermeture ; avec « réduire les animations », simple fondu. Flèches, Échap, balayage tactile.
import { lenis } from './motion';

let items: HTMLAnchorElement[] = [];
let index = 0;
let opener: HTMLElement | null = null;
let closing = false;
let loadToken = 0;

const EASE_IN = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_OUT = 'cubic-bezier(0.7, 0, 0.84, 0)';
const BACKDROP = 'rgba(10, 9, 9, 0.94)';

const dialog = () => document.getElementById('lightbox') as HTMLDialogElement | null;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lbImg = (d: HTMLDialogElement) => d.querySelector<HTMLImageElement>('[data-lb-img]')!;
const thumbOf = (a: HTMLAnchorElement | undefined) => a?.querySelector('img') ?? null;
const controls = (d: HTMLDialogElement) => Array.from(d.querySelectorAll<HTMLElement>('button, figcaption, [data-lb-count]'));

/** Vignette visible à l'écran (sinon pas d'effet d'agrandissement, juste un fondu). */
function visibleRect(el: Element | null) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
  return r;
}

/** Transformation qui place l'image agrandie (rect F) exactement sur la vignette T, recadrage compris. */
function flipFrames(F: DOMRect, T: DOMRect) {
  const s = Math.max(T.width / F.width, T.height / F.height);
  const cx = Math.max(0, (F.width - T.width / s) / 2);
  const cy = Math.max(0, (F.height - T.height / s) / 2);
  const dx = T.left + T.width / 2 - (F.left + F.width / 2);
  const dy = T.top + T.height / 2 - (F.top + F.height / 2);
  return [
    { transform: `translate(${dx}px, ${dy}px) scale(${s})`, clipPath: `inset(${cy}px ${cx}px round ${4 / s}px)` },
    { transform: 'none', clipPath: 'inset(0px 0px round 4px)' },
  ];
}

function show(i: number, animate = true) {
  const d = dialog();
  if (!d || !items.length) return;
  index = (i + items.length) % items.length;
  const a = items[index];
  const img = lbImg(d);
  const thumb = thumbOf(a);
  // Taille finale connue tout de suite (ratio de la vignette) : l'agrandissement vise la bonne
  // place avant même que la grande image soit chargée ; la vignette sert d'image d'attente.
  const w = Number(thumb?.getAttribute('width')) || 0;
  const h = Number(thumb?.getAttribute('height')) || 0;
  img.style.aspectRatio = w && h ? `${w} / ${h}` : '';
  img.style.width = w && h ? `min(90vw, calc(85vh * ${w / h}))` : '';
  img.removeAttribute('srcset');
  img.src = thumb?.currentSrc || a.href;
  const token = ++loadToken;
  const full = new Image();
  full.sizes = '90vw';
  if (a.dataset.srcset) full.srcset = a.dataset.srcset;
  full.src = a.href;
  full.decode().catch(() => {}).then(() => {
    if (token !== loadToken || !d.open) return;
    if (a.dataset.srcset) img.srcset = a.dataset.srcset;
    img.src = a.href;
  });
  img.alt = a.dataset.alt || thumb?.alt || '';
  const caption = d.querySelector<HTMLElement>('[data-lb-caption]');
  if (caption) caption.textContent = a.dataset.caption || '';
  const count = d.querySelector<HTMLElement>('[data-lb-count]');
  if (count) count.textContent = items.length > 1 ? `${index + 1} / ${items.length}` : '';
  if (animate) img.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });
}

function open(link: HTMLAnchorElement) {
  const d = dialog();
  if (!d) return false;
  const group = link.dataset.lightbox;
  items = Array.from(document.querySelectorAll<HTMLAnchorElement>(`a[data-lightbox="${CSS.escape(group || '')}"]`));
  opener = link;
  closing = false;
  d.dataset.count = String(items.length);
  show(Math.max(0, items.indexOf(link)), false);
  d.showModal();
  d.classList.add('active');
  d.querySelector<HTMLElement>('[data-lb-close]')?.focus({ preventScroll: true });
  lenis?.stop();

  const img = lbImg(d);
  const from = visibleRect(thumbOf(link));
  if (reduced() || !from) {
    d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 150 : 250, easing: 'ease-out' });
    return true;
  }
  const to = img.getBoundingClientRect();
  d.animate([{ backgroundColor: 'rgba(10, 9, 9, 0)' }, { backgroundColor: BACKDROP }], { duration: 450, easing: 'ease-out' });
  img.animate(flipFrames(to, from), { duration: 650, easing: EASE_IN });
  controls(d).forEach(el => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300, easing: 'ease-out', fill: 'backwards' }));
  return true;
}

/** Fermeture animée : la photo retourne à sa vignette (si elle est à l'écran), puis le dialog se ferme. */
function close() {
  const d = dialog();
  if (!d?.open || closing) return;
  closing = true;
  const img = lbImg(d);
  const to = visibleRect(thumbOf(items[index]));
  let anim: Animation;
  if (reduced() || !to) {
    anim = d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced() ? 150 : 220, easing: 'ease-in', fill: 'forwards' });
  } else {
    const from = img.getBoundingClientRect();
    const [start, end] = flipFrames(from, to);
    anim = img.animate([end, start], { duration: 450, easing: EASE_OUT, fill: 'forwards' });
    d.animate([{ backgroundColor: BACKDROP }, { backgroundColor: 'rgba(10, 9, 9, 0)' }], { duration: 450, easing: 'ease-in', fill: 'forwards' });
    controls(d).forEach(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }));
  }
  anim.finished.catch(() => {}).then(() => {
    d.close();
    d.getAnimations({ subtree: true }).forEach(a => a.cancel());
  });
}

document.addEventListener('click', event => {
  const target = event.target as Element | null;
  const link = target?.closest?.<HTMLAnchorElement>('a[data-lightbox]');
  if (link && !(event as MouseEvent).metaKey && !(event as MouseEvent).ctrlKey) {
    // Phase de capture : on passe avant le router client, qui tenterait de naviguer vers l'image.
    if (open(link)) { event.preventDefault(); event.stopPropagation(); }
    return;
  }
  const d = dialog();
  if (!d?.open || !target || closing) return;
  if (target.closest('[data-lb-close]') || target === d) close();
  else if (target.closest('[data-lb-next]') || target.closest('[data-lb-img]')) show(index + 1);
  else if (target.closest('[data-lb-prev]')) show(index - 1);
}, true);

document.addEventListener('keydown', event => {
  const d = dialog();
  if (!d?.open || closing) return;
  if (event.key === 'ArrowRight') show(index + 1);
  if (event.key === 'ArrowLeft') show(index - 1);
});

// Échap : fermeture animée plutôt que la fermeture sèche du navigateur.
document.addEventListener('cancel', event => {
  if ((event.target as HTMLElement).id !== 'lightbox') return;
  event.preventDefault();
  close();
}, true);

// Balayage horizontal (tactile) : photo suivante / précédente ; vers le bas : fermeture.
let touch: { x: number; y: number } | null = null;
document.addEventListener('touchstart', event => {
  const d = dialog();
  if (!d?.open || event.touches.length !== 1) { touch = null; return; }
  touch = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });
document.addEventListener('touchend', event => {
  const d = dialog();
  if (!d?.open || !touch || closing) return;
  const dx = event.changedTouches[0].clientX - touch.x;
  const dy = event.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    show(index + (dx < 0 ? 1 : -1));
    event.preventDefault();
  } else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) {
    close();
    event.preventDefault();
  }
});

// Fermeture (quelle qu'en soit la cause) : état remis à zéro, focus rendu.
document.addEventListener('close', event => {
  const d = event.target as HTMLElement;
  if (d.id !== 'lightbox') return;
  closing = false;
  loadToken++;
  d.classList.remove('active');
  const img = d.querySelector<HTMLImageElement>('[data-lb-img]');
  img?.removeAttribute('src');
  img?.removeAttribute('srcset');
  lenis?.start();
  opener?.focus({ preventScroll: true });
  opener = null;
}, true);

// Navigation pendant que la lightbox est ouverte (retour arrière) : on la ferme sans animation.
document.addEventListener('astro:before-swap', () => {
  const d = dialog();
  if (d?.open) d.close();
});
