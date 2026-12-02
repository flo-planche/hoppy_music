// Contexte de rendu : helpers de présentation des événements (libellés, dates FR, CTA, photos).
// Fonctions pures : l'horloge `now` est injectée (voir data.mjs).
import {
  publishedEvents, upcomingEvents, pastEvents, unannouncedEvents,
  temporalState, ticketState, isActive, hasPage, eventPath, endInstant,
  formatDateLong, formatHours, formatTime, hasTime, endsNextDay, capitalize, year, toInstant, parisParts,
} from './events.mjs';
import { imageSize } from './images.mjs';

export function ctx(site, events, now, photoManifest = {}) {
  const abs = path => site.baseUrl + path;
  const orgId = abs('/#association');
  const brandId = abs('/#brand');
  const dept = e => e.venue?.department || site.organization.department;

  const theme = e => e.theme || e.shortTitle || e.title;
  const plainName = e => (e.kind === 'session' ? `Hoppy Music Session ${theme(e)}` : `Hoppy Music Festival ${year(e)}`);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  /** Titre HTML avec le mot « Session » en Permanent Marker (à rendre avec set:html). */
  const headingHtml = e => (e.kind === 'session'
    ? `Hoppy Music <span class="session-word">Session</span> ${esc(theme(e))}`
    : `Hoppy Music Festival ${esc(year(e))}`);
  // Insécable avant le tiret et dans « #3 » : jamais de ligne qui commence par « — » ni de numéro orphelin.
  const titleHtml = e => esc(e.title).replace(' — ', '&nbsp;— ').replace(/ #(\d)/g, '&nbsp;#$1').replace('Hoppy Music Session', 'Hoppy Music <span class="session-word">Session</span>');
  const linkLabel = e => (e.kind === 'session' ? `Découvrir la Session ${theme(e)} ${year(e)}` : `Découvrir l'édition ${year(e)}`);

  // --- Photos ----------------------------------------------------------------
  /** Normalise une image (manifeste ou events.json) : { src, src800, width, height, alt, … }. */
  const photo = img => {
    if (!img) return null;
    const size = img.width && img.height ? { width: img.width, height: img.height } : imageSize(img.src);
    return { src800: null, ...img, ...(size || {}) };
  };
  /** Photos du manifeste data/photos.json pour un événement (ou un groupe : « benevoles »). */
  const manifest = key => (photoManifest[key] || []).map(photo);
  /** Photo réelle de l'événement (jamais l'affiche) : heroCandidate, sinon 1re photo non-affiche. */
  const heroPhoto = e => {
    const list = manifest(e.id).filter(p => p.subject !== 'affiche');
    return list.find(p => p.heroCandidate) || list[0] || photo((e.images || [])[0]) || photo(site.defaultImage);
  };
  /** Ancien comportement des cartes : l'affiche si elle existe, sinon la 1re image. */
  const posterOrImage = e => photo(e.poster || e.images?.[0] || site.defaultImage);
  /** Images de l'événement pour le JSON-LD et la galerie : photos d'abord, affiche ensuite. */
  const photos = e => {
    const m = manifest(e.id).filter(p => p.subject !== 'affiche');
    const list = m.length ? m : (e.images || []).map(photo);
    return [...list, ...(e.poster ? [photo(e.poster)] : [])];
  };
  const galleryPhotos = e => {
    const m = manifest(e.id).filter(p => p.subject !== 'affiche');
    return m.length ? m : (e.images || []).map(photo);
  };

  // --- Lieux, dates ------------------------------------------------------------
  const venueLine = e => {
    const v = e.venue;
    if (!v) return '';
    const cityPart = [v.postalCode, v.city].filter(Boolean).join(' ');
    return [v.name, v.street, cityPart].filter(Boolean).join(', ');
  };
  const placeShort = e => (e.venue?.name ? `${e.venue.name}, ${e.venue.city}` : e.venue?.city || '');

  const hoursPhrase = e => {
    if (!hasTime(e.startDate)) return '';
    const start = formatTime(toInstant(e.startDate));
    if (!e.endDate) return `, à partir de ${start}`;
    const end = formatTime(toInstant(e.endDate));
    const night = endsNextDay(e) && parisParts(toInstant(e.endDate)).h < 6 ? ' du matin' : '';
    return `, de ${start} à ${end}${night}`;
  };

  const dateText = e => {
    if (e.endDate && !hasTime(e.endDate) && e.endDate !== e.startDate) {
      return `Du ${formatDateLong(e)} au ${formatDateLong({ startDate: e.endDate })}`;
    }
    return capitalize(formatDateLong(e));
  };
  const nightEnd = e => Boolean(e.endDate && hasTime(e.endDate) && endsNextDay(e) && parisParts(toInstant(e.endDate)).h < 6);
  const dateLine = e => {
    const hours = formatHours(e);
    return dateText(e) + (hours ? ` — ${hours}` : '');
  };

  // --- États ---------------------------------------------------------------------
  const statusPrefix = e => {
    if (e.status === 'cancelled') return 'Annulée';
    if (e.status === 'postponed') return 'Reportée';
    const t = temporalState(e, now);
    if (t === 'upcoming') return e.status === 'rescheduled' ? 'Nouvelle date' : 'À venir';
    if (t === 'ongoing') return 'En cours';
    return '';
  };

  const statusLabel = e => {
    const base = e.kind === 'session'
      ? `Session #${e.edition}${e.badge ? ' — ' + e.badge : ''}`
      : `Festival — ${e.shortTitle}`;
    const prefix = statusPrefix(e);
    const fixed = e.kind === 'festival' && prefix === 'Annulée' ? 'Annulé' : e.kind === 'festival' && prefix === 'Reportée' ? 'Reporté' : prefix;
    return fixed ? `${fixed} — ${base}` : base;
  };

  const leadParagraph = e => {
    const fem = e.kind === 'session';
    const t = temporalState(e, now);
    const name = fem ? `La Hoppy Music Session #${e.edition} (${theme(e)})` : `Le Hoppy Music Festival ${year(e)} (${e.shortTitle})`;
    const place = e.venue ? ` à ${e.venue.city}${e.venue.name ? ` (${e.venue.name})` : ''}, dans le ${dept(e)}` : '';
    let verb;
    if (e.status === 'cancelled' || e.status === 'postponed') verb = 'devait se tenir';
    else if (t === 'past') verb = fem ? "s'est tenue" : "s'est tenu";
    else if (t === 'ongoing') verb = 'se déroule';
    else verb = 'aura lieu';
    const first = e.startDate ? `${name} ${verb} le ${formatDateLong(e)}${hoursPhrase(e)}${place}.` : `${name} est en préparation.`;
    let status = '';
    if (e.status === 'cancelled') status = fem ? ' Elle est annulée.' : ' Il est annulé.';
    if (e.status === 'postponed') status = fem ? ' Elle est reportée : la nouvelle date sera annoncée ici.' : ' Il est reporté : la nouvelle date sera annoncée ici.';
    const org = t === 'past'
      ? (fem ? ' Elle était organisée par l’association Culture Louvres et Alentours.' : ' Il était organisé par l’association Culture Louvres et Alentours.')
      : (fem ? ' Elle est organisée par l’association Culture Louvres et Alentours.' : ' Il est organisé par l’association Culture Louvres et Alentours.');
    return first + status + org;
  };

  /** Lien de réservation si la billetterie est ouverte ; `hideAfter` alimente le garde-fou navigateur. */
  const ticketLink = e => (ticketState(e, now) === 'open'
    ? { href: e.ticketing.url, hideAfter: new Date(endInstant(e)).toISOString() }
    : null);

  const ticketText = e => {
    switch (ticketState(e, now)) {
      case 'open': return 'Billetterie ouverte';
      case 'sold-out': return 'Complet';
      case 'closed': return 'Billetterie fermée';
      case 'cancelled': return e.ticketing?.cancellationInfo || 'Événement annulé';
      case 'postponed': return e.ticketing?.postponementInfo || 'Événement reporté — billetterie suspendue';
      case 'none': return 'Événement terminé';
      default: return 'Billetterie non ouverte pour le moment';
    }
  };

  // --- Listes (raccourcis) -------------------------------------------------------
  const lists = {
    published: () => publishedEvents(events),
    withPage: () => publishedEvents(events).filter(hasPage),
    upcoming: () => upcomingEvents(events, now).filter(hasPage),
    announced: () => unannouncedEvents(events, now),
    past: () => pastEvents(events, now).filter(hasPage),
    sessions: () => publishedEvents(events).filter(e => e.kind === 'session' && hasPage(e)),
    festivals: () => publishedEvents(events).filter(e => e.kind === 'festival' && hasPage(e)),
  };

  return {
    site, events, now, photoManifest, abs, orgId, brandId, theme, plainName, headingHtml, titleHtml, linkLabel,
    photo, manifest, heroPhoto, posterOrImage, photos, galleryPhotos,
    venueLine, placeShort, dateLine, dateText, nightEnd, statusLabel, leadParagraph, ticketLink, ticketText, dept,
    state: e => temporalState(e, now), ticket: e => ticketState(e, now), active: e => isActive(e, now),
    path: eventPath, year, lists,
    copyrightYear: parisParts(now).y,
    // Saison dont on attend les dates quand rien n'est confirmé : l'année en cours jusqu'en
    // août, l'année suivante à partir de septembre (après le festival).
    season: parisParts(now).mo >= 9 ? parisParts(now).y + 1 : parisParts(now).y,
  };
}
