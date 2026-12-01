// Lightbox accessible (<dialog> natif : focus piégé, Échap, retour du focus).
// Ouverture par délégation sur tout lien [data-lightbox="<groupe>"] (composant Gallery,
// PosterThumb…) : le lien pointe vers l'image, il fonctionne donc aussi sans JS.
import { lenis } from './motion';

let items: HTMLAnchorElement[] = [];
let index = 0;
let opener: HTMLElement | null = null;

const dialog = () => document.getElementById('lightbox') as HTMLDialogElement | null;

function show(i: number) {
  const d = dialog();
  if (!d || !items.length) return;
  index = (i + items.length) % items.length;
  const a = items[index];
  const img = d.querySelector<HTMLImageElement>('[data-lb-img]')!;
  img.removeAttribute('srcset');
  img.src = a.href;
  if (a.dataset.srcset) img.srcset = a.dataset.srcset;
  img.alt = a.dataset.alt || a.querySelector('img')?.alt || '';
  const caption = d.querySelector<HTMLElement>('[data-lb-caption]');
  if (caption) caption.textContent = a.dataset.caption || '';
  const count = d.querySelector<HTMLElement>('[data-lb-count]');
  if (count) count.textContent = items.length > 1 ? `${index + 1} / ${items.length}` : '';
  img.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });
}

function open(link: HTMLAnchorElement) {
  const d = dialog();
  if (!d) return false;
  const group = link.dataset.lightbox;
  items = Array.from(document.querySelectorAll<HTMLAnchorElement>(`a[data-lightbox="${CSS.escape(group || '')}"]`));
  opener = link;
  d.dataset.count = String(items.length);
  show(Math.max(0, items.indexOf(link)));
  d.showModal();
  d.classList.add('active');
  lenis?.stop();
  return true;
}

function close() {
  const d = dialog();
  if (!d?.open) return;
  d.close();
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
  if (!d?.open || !target) return;
  if (target.closest('[data-lb-close]') || target === d) close();
  else if (target.closest('[data-lb-next]') || target.closest('[data-lb-img]')) show(index + 1);
  else if (target.closest('[data-lb-prev]')) show(index - 1);
}, true);

document.addEventListener('keydown', event => {
  const d = dialog();
  if (!d?.open) return;
  if (event.key === 'ArrowRight') show(index + 1);
  if (event.key === 'ArrowLeft') show(index - 1);
});

// Fermeture (bouton, Échap, clic sur le fond) : état remis à zéro, focus rendu.
document.addEventListener('close', event => {
  const d = event.target as HTMLElement;
  if (d.id !== 'lightbox') return;
  d.classList.remove('active');
  d.querySelector<HTMLImageElement>('[data-lb-img]')?.removeAttribute('src');
  lenis?.start();
  opener?.focus();
  opener = null;
}, true);
