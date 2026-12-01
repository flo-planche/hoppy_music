// Point d'entrée des scripts communs (chargé une fois par BaseLayout).
import './lifecycle';
import './transitions';
import './motion';
import './lightbox';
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
document.addEventListener('click', event => {
  const link = (event.target as Element | null)?.closest?.('.email-link');
  if (!link) return;
  // Capture : avant le router client (sinon il suivrait le lien de repli vers /qui-sommes-nous/#contact).
  event.preventDefault();
  event.stopPropagation();
  window.location.href = 'mailto:' + 'culturelouvres' + '@' + 'gmail.com';
}, true);

// Navigation transparente en haut de l'accueil, opaque après défilement.
onPage('.nav[data-transparent]', nav => {
  const update = () => nav.classList.toggle('scrolled', window.scrollY > 50);
  update();
  window.addEventListener('scroll', update, { passive: true });
  return () => window.removeEventListener('scroll', update);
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
