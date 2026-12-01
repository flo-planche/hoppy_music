// Point d'entrée des scripts communs (chargé une fois par BaseLayout).
import './lifecycle';
import './transitions';
import './motion';
import './lightbox';
import './analytics';
import { onPage } from './lifecycle';

// Garde-fou temporel : retire les éléments datés (bouton de réservation…) dès que
// leur échéance est passée, en attendant le rebuild horaire (voir .github/workflows/site.yml).
function hideExpired() {
  document.querySelectorAll<HTMLElement>('[data-hide-after]').forEach(el => {
    const limit = Date.parse(el.dataset.hideAfter || '');
    if (!Number.isNaN(limit) && Date.now() >= limit) el.remove();
  });
}
onPage(null, () => {
  hideExpired();
  const timer = window.setInterval(hideExpired, 60_000);
  return () => window.clearInterval(timer);
});

// E-mail anti-spam : adresse assemblée au clic, jamais en clair dans le HTML.
// <a href="/qui-sommes-nous/#contact" class="email-link" data-email-subject="Proposer un artiste">
// L'objet est accepté en clair ou déjà encodé (%20…) ; il est réencodé pour le mailto.
// Écrite à l'envers : ni le HTML ni le JS minifié ne contiennent l'adresse lisible.
const address = () => ['moc.liamg', 'servuolerutluc'].map(p => p.split('').reverse().join('')).reverse().join('@');
function mailSubject(raw: string | undefined) {
  if (!raw) return '';
  let text = raw;
  try { text = decodeURIComponent(raw); } catch { /* « 100 % » : texte brut */ }
  return text.trim() ? '?subject=' + encodeURIComponent(text.trim()) : '';
}
document.addEventListener('click', event => {
  const link = (event.target as Element | null)?.closest?.<HTMLElement>('.email-link');
  if (!link) return;
  // Capture : avant le router client (sinon il suivrait le lien de repli vers /qui-sommes-nous/#contact).
  event.preventDefault();
  event.stopPropagation();
  window.location.href = 'mailto:' + address() + mailSubject(link.dataset.emailSubject);
}, true);

// Navigation : transparente en haut de l'accueil puis opaque ; sur mobile/tablette, le grand
// houblon se réduit dès qu'on défile (.is-compact) et se retire quand on descend (.is-away).
onPage('#nav', nav => {
  const transparent = nav.hasAttribute('data-transparent');
  let lastY = window.scrollY;
  let frame = 0;
  const update = () => {
    frame = 0;
    const y = window.scrollY;
    if (transparent) nav.classList.toggle('scrolled', y > 50);
    nav.classList.toggle('is-compact', y > 40);
    if (Math.abs(y - lastY) > 6) {
      nav.classList.toggle('is-away', y > lastY && y > 240);
      lastY = y;
    }
  };
  const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', onScroll);
  };
});

// Révélations CSS historiques (.reveal, .split-left, .split-right) : simple IntersectionObserver.
onPage(null, () => {
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      io.unobserve(entry.target);
    }
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal, .split-left, .split-right').forEach(el => io.observe(el));
  return () => io.disconnect();
});
