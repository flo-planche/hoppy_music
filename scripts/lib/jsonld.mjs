// Données structurées Schema.org.
/* eslint-disable no-unused-vars */
import {
  validateEvents, publishedEvents, upcomingEvents, pastEvents, unannouncedEvents,
  temporalState, ticketState, isActive, hasPage, eventPath, endInstant, startInstant,
  lastModified, formatDateLong, formatDateShort, formatHours, formatTime, hasTime,
  endsNextDay, capitalize, year, toInstant, parisDateString, parisParts,
} from './events.mjs';
import { esc, jsonLd, indent, imageSize, imgTag } from './html.mjs';
import { ctx } from './context.mjs';
import { layout, footer, ICONS } from './layout.mjs';
import { sessionCard, eventListItem, announcedItem, socialSentence } from './components.mjs';

export function organizationLd(c) {
  const { site, abs } = c;
  return {
    '@type': 'Organization',
    '@id': c.orgId,
    name: site.organization.name,
    url: abs('/association/'),
    logo: { '@type': 'ImageObject', url: abs(site.logo) },
    foundingDate: String(site.organization.foundingYear),
    address: {
      '@type': 'PostalAddress',
      addressLocality: site.organization.city,
      postalCode: site.organization.postalCode,
      addressRegion: site.organization.region,
      addressCountry: 'FR',
    },
    brand: { '@type': 'Brand', name: site.name },
    sameAs: [site.organization.website, site.organization.helloasso, ...site.socials.map(s => s.url)].filter(Boolean),
  };
}

export function websiteLd(c) {
  return {
    '@type': 'WebSite',
    '@id': c.abs('/#website'),
    url: c.abs('/'),
    name: c.site.name,
    inLanguage: 'fr-FR',
    publisher: { '@id': c.orgId },
  };
}

export function breadcrumbLd(c, crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((cr, i) => ({ '@type': 'ListItem', position: i + 1, name: cr.name, item: c.abs(cr.path) })),
  };
}

export const STATUS_LD = {
  scheduled: 'https://schema.org/EventScheduled',
  cancelled: 'https://schema.org/EventCancelled',
  postponed: 'https://schema.org/EventPostponed',
  rescheduled: 'https://schema.org/EventRescheduled',
};

export function eventLd(c, e) {
  const url = c.abs(eventPath(e));
  const ld = {
    '@type': e.kind === 'festival' ? ['Festival', 'MusicEvent'] : 'MusicEvent',
    '@id': url + '#event',
    url,
    name: e.title,
    description: c.leadParagraph(e) + (e.description ? ' ' + e.description : ''),
    startDate: e.startDate,
    eventStatus: STATUS_LD[e.status],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    inLanguage: 'fr-FR',
  };
  if (e.endDate) ld.endDate = e.endDate;
  if (e.status === 'rescheduled' && e.previousStartDate) ld.previousStartDate = e.previousStartDate;
  if (e.venue) {
    const address = { '@type': 'PostalAddress', addressLocality: e.venue.city, addressRegion: c.site.organization.region, addressCountry: e.venue.country || 'FR' };
    if (e.venue.street) address.streetAddress = e.venue.street;
    if (e.venue.postalCode) address.postalCode = e.venue.postalCode;
    ld.location = { '@type': 'Place', name: e.venue.name || e.venue.city, address };
  }
  const imgs = c.photos(e).slice(0, 3).map(p => c.abs(p.src));
  if (imgs.length) ld.image = imgs;
  ld.organizer = { '@type': 'Organization', '@id': c.orgId, name: c.site.organization.name, url: c.abs('/association/') };
  const performers = (e.performers || []).filter(p => p.type);
  if (performers.length) ld.performer = performers.map(p => ({ '@type': p.type, name: p.name, ...(p.url ? { url: p.url } : {}) }));
  // Offres uniquement pour une vente réelle et en cours (jamais pour une archive).
  const ts = ticketState(e, c.now);
  if ((ts === 'open' || ts === 'sold-out') && e.offers?.length) {
    ld.offers = e.offers.map(o => ({
      '@type': 'Offer',
      name: o.label,
      price: o.price,
      priceCurrency: o.currency,
      url: e.ticketing.url,
      availability: ts === 'open' ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
    }));
  }
  return ld;
}
