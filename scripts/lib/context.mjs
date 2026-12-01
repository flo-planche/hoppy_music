// Contexte de rendu : helpers de présentation des événements (libellés, dates, CTA).
/* eslint-disable no-unused-vars */
import {
  validateEvents, publishedEvents, upcomingEvents, pastEvents, unannouncedEvents,
  temporalState, ticketState, isActive, hasPage, eventPath, endInstant, startInstant,
  lastModified, formatDateLong, formatDateShort, formatHours, formatTime, hasTime,
  endsNextDay, capitalize, year, toInstant, parisDateString, parisParts,
} from './events.mjs';
import { esc, jsonLd, indent, imageSize, imgTag } from './html.mjs';
import { organizationLd, websiteLd, breadcrumbLd, eventLd, STATUS_LD } from './jsonld.mjs';
import { layout, footer, ICONS } from './layout.mjs';
import { sessionCard, eventListItem, announcedItem, socialSentence } from './components.mjs';

export function ctx(site, events, now) {
  const abs = path => site.baseUrl + path;
  const orgId = abs('/#association');
  const dept = e => e.venue?.department || site.organization.department;

  const theme = e => e.theme || e.shortTitle || e.title;
  const plainName = e => (e.kind === 'session' ? `Hoppy Music Session ${theme(e)}` : `Hoppy Music Festival ${year(e)}`);
  const headingHtml = e => (e.kind === 'session'
    ? `Hoppy Music <span class="session-word">Session</span> ${esc(theme(e))}`
    : `Hoppy Music Festival ${esc(year(e))}`);
  const linkLabel = e => (e.kind === 'session' ? `Découvrir la Session ${theme(e)} ${year(e)}` : `Découvrir l'édition ${year(e)}`);
  const posterOrImage = e => e.poster || e.images?.[0] || site.defaultImage;
  const photos = e => [...(e.poster ? [e.poster] : []), ...(e.images || [])];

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
    if (e.status === 'cancelled') verb = 'devait se tenir';
    else if (e.status === 'postponed') verb = 'devait se tenir';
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

  const ticketCta = (e, cls, label = 'Réserver ma place') => {
    if (ticketState(e, now) !== 'open') return '';
    return `<a href="${esc(e.ticketing.url)}" target="_blank" rel="noopener" class="${cls}" data-hide-after="${new Date(endInstant(e)).toISOString()}">${esc(label)}</a>`;
  };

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

  return {
    site, events, now, abs, orgId, theme, plainName, headingHtml, linkLabel, posterOrImage, photos,
    venueLine, placeShort, dateLine, dateText, nightEnd, statusLabel, leadParagraph, ticketCta, ticketText, dept,
  };
}
