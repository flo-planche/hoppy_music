// Données structurées Schema.org (sérialisées par BaseLayout dans un @graph).
import { ticketState, eventPath } from './events.mjs';

export const ABOUT_PATH = '/qui-sommes-nous/';

/** L'association Culture Louvres et Alentours (organisatrice). */
export function organizationLd(c) {
  const { site, abs } = c;
  const o = site.organization;
  return {
    '@type': 'Organization',
    '@id': c.orgId,
    name: o.name,
    ...(o.alternateName ? { alternateName: o.alternateName } : {}),
    url: abs(ABOUT_PATH),
    logo: { '@type': 'ImageObject', url: abs(site.logo) },
    foundingDate: String(o.foundingYear),
    address: {
      '@type': 'PostalAddress',
      ...(o.street ? { streetAddress: o.street } : {}),
      addressLocality: o.city,
      postalCode: o.postalCode,
      addressRegion: o.region,
      addressCountry: 'FR',
    },
    brand: { '@id': c.brandId },
    sameAs: [o.website, o.helloasso, o.wikidata].filter(Boolean),
  };
}

/** La marque Hoppy Music (comptes Instagram / Facebook). */
export function brandLd(c) {
  const { site, abs } = c;
  return {
    '@type': 'Brand',
    '@id': c.brandId,
    name: site.brand?.name || site.name,
    url: abs('/'),
    logo: abs(site.brand?.logo || site.logo),
    sameAs: [...site.socials.map(s => s.url), site.brand?.wikidata].filter(Boolean),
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
    about: { '@id': c.brandId },
  };
}

/** @param {{ name: string, path: string }[]} crumbs */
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
  if (e.doorTime) ld.doorTime = e.doorTime;
  if (e.status === 'rescheduled' && e.previousStartDate) ld.previousStartDate = e.previousStartDate;
  if (e.isAccessibleForFree === true) ld.isAccessibleForFree = true;
  if (e.venue) {
    const address = { '@type': 'PostalAddress', addressLocality: e.venue.city, addressRegion: c.site.organization.region, addressCountry: e.venue.country || 'FR' };
    if (e.venue.street) address.streetAddress = e.venue.street;
    if (e.venue.postalCode) address.postalCode = e.venue.postalCode;
    ld.location = { '@type': 'Place', name: e.venue.name || e.venue.city, address, ...(e.venue.note ? { description: e.venue.note } : {}) };
  }
  // Première image = visuel de partage de la page (photo du hero), puis deux autres photos.
  const hero = c.heroPhoto(e);
  const imgs = [...new Set([hero?.src, ...c.photos(e).map(p => p.src)].filter(Boolean))].slice(0, 3).map(src => c.abs(src));
  if (imgs.length) ld.image = imgs;
  ld.organizer = { '@type': 'Organization', '@id': c.orgId, name: c.site.organization.name, url: c.abs(ABOUT_PATH) };
  const performers = (e.performers || []).filter(p => p.type);
  if (performers.length) {
    ld.performer = performers.map(p => ({
      '@type': p.type, name: p.name,
      ...(p.url ? { url: p.url } : {}),
      ...(p.instagram ? { sameAs: [p.instagram] } : {}),
    }));
  }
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

/** Sérialise un graphe JSON-LD sans possibilité de fermer la balise <script>. */
export function serializeLd(nodes) {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }, null, 2)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
