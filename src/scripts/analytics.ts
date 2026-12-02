// Mesure des actions (Umami, sans cookie). Sans identifiant de site au build, le script
// Umami n'est pas chargé et `track` ne fait rien. Un seul écouteur délégué pour tout le
// site : il survit aux navigations du ClientRouter. Les noms d'événements sont en français
// et courts, pour être lisibles dans le tableau de bord. Liste : docs/mesure-audience.md.
import { onPage } from './lifecycle';

type Data = Record<string, string | number>;
declare global {
  interface Window { umami?: { track: (name: string, data?: Data) => void } }
}

export function track(name: string, data?: Data) {
  try { window.umami?.track(name, data); } catch { /* la mesure ne doit jamais casser le site */ }
}

const page = () => location.pathname;
const zone = (el: Element) =>
  el.closest('.nav') ? 'menu' : el.closest('.tabbar') ? 'barre-mobile' : el.closest('footer') ? 'pied-de-page'
    : el.closest('.hm-hero, .ev-hero, [data-hero]') ? 'haut-de-page' : 'contenu';

function network(host: string) {
  if (host.includes('instagram.')) return 'instagram';
  if (host.includes('facebook.') || host === 'fb.me') return 'facebook';
  return null;
}

document.addEventListener('click', event => {
  const target = event.target as Element | null;
  if (!target?.closest) return;

  const button = target.closest<HTMLElement>('button[data-filter], [data-hero-pause], [data-ev-marquee-pause]');
  if (button) {
    if (button.dataset.filter) track('filtre-agenda', { filtre: button.dataset.filter });
    else track('pause-animation', { page: page() });
    return;
  }

  const a = target.closest<HTMLAnchorElement>('a[href]');
  if (!a) return;
  const where = zone(a);

  // Nom explicite posé dans le HTML (data-track="don-footer"…).
  if (a.dataset.track) { track(a.dataset.track, { page: page(), zone: where }); return; }
  if (a.matches('[data-lightbox]')) { track('photo-agrandie', { page: page() }); return; }
  if (a.classList.contains('email-link')) { track('contact-email', { page: page(), sujet: a.dataset.emailSubject || '' }); return; }

  let url: URL;
  try { url = new URL(a.href, location.href); } catch { return; }

  if (url.origin !== location.origin) {
    const host = url.hostname.replace(/^www\./, '');
    if (host.endsWith('helloasso.com')) {
      track(url.pathname.includes('/evenements/') ? 'billetterie' : 'helloasso', { page: page(), zone: where, lien: url.pathname });
    } else if (network(host)) {
      track('reseau-social', { reseau: network(host)!, page: page(), zone: where });
    } else {
      track('lien-sortant', { site: host, page: page() });
    }
    return;
  }

  // Liens internes : cartes d'événement et menus (les pages vues sont comptées par Umami).
  if (a.closest('[data-vt-card]') || a.querySelector('[data-vt-name]')) track('carte-evenement', { vers: url.pathname, depuis: page() });
  else if (where !== 'contenu') track('navigation', { vers: url.pathname, zone: where });
});

// Lecture : la page a été parcourue aux trois quarts (une fois par page vue).
onPage(null, () => {
  if (document.querySelector('[data-page-404]')) track('page-introuvable', { page: page() });
  let sent = false;
  const onScroll = () => {
    if (sent) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max > 400 && window.scrollY / max >= 0.75) { sent = true; track('lecture-75', { page: page() }); }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => window.removeEventListener('scroll', onScroll);
});
