#!/usr/bin/env node
// Générateur statique Hoppy Music — sans dépendance (Node ≥ 20).
//
// Source de vérité : data/events.json + data/site.json.
// Produit :
//   - les régions <!-- gen:xxx --> de index.html (hero, à la une, sessions, festival, JSON-LD…)
//   - les pages /festival/, /festival/<année>/, /sessions/, /sessions/<slug>/,
//     /agenda/, /infos-pratiques/, /association/, 404.html
//   - assets/css/site.css (styles de l'accueil + styles des pages internes)
//   - sitemap.xml, robots.txt, llms.txt
//
// Usage :
//   node scripts/generate.mjs                 # génère avec l'heure actuelle
//   node scripts/generate.mjs --now=2026-11-21T16:59:00+01:00   # horloge fixe (recette)
//   node scripts/generate.mjs --check         # échoue si les fichiers commités ne sont pas à jour
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  validateEvents, publishedEvents, upcomingEvents, pastEvents, unannouncedEvents,
  temporalState, ticketState, isActive, hasPage, eventPath, endInstant, startInstant,
  lastModified, formatDateLong, formatDateShort, formatHours, formatTime, hasTime,
  endsNextDay, capitalize, year, toInstant, parisDateString, parisParts,
} from './lib/events.mjs';

export const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

export function esc(value) {
  return String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** Sérialise du JSON-LD sans possibilité de fermer la balise <script>. */
export function jsonLd(data) {
  const json = JSON.stringify(data, null, 2)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `<script type="application/ld+json">\n${json}\n</script>`;
}

function indent(html, spaces) {
  const pad = ' '.repeat(spaces);
  return html.split('\n').map(l => (l.trim() ? pad + l : l)).join('\n');
}

const sizeCache = new Map();
/** Dimensions intrinsèques d'une image JPEG/PNG du dépôt (null si inconnues). */
export function imageSize(src) {
  if (sizeCache.has(src)) return sizeCache.get(src);
  let size = null;
  try {
    const buf = readFileSync(join(ROOT, src.replace(/^\//, '')));
    if (buf[0] === 0x89 && buf[1] === 0x50) {
      size = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    } else if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
          size = { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
          break;
        }
        i += 2 + len;
      }
    }
  } catch { size = null; }
  sizeCache.set(src, size);
  return size;
}

function imgTag({ src, alt }, attrs = '') {
  const size = imageSize(src);
  const dims = size ? ` width="${size.width}" height="${size.height}"` : '';
  return `<img src="${esc(src)}" alt="${esc(alt)}"${dims}${attrs ? ' ' + attrs : ''}>`;
}

// ---------------------------------------------------------------------------
// Présentation des événements
// ---------------------------------------------------------------------------

function ctx(site, events, now) {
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

// ---------------------------------------------------------------------------
// JSON-LD
// ---------------------------------------------------------------------------

function organizationLd(c) {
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

function websiteLd(c) {
  return {
    '@type': 'WebSite',
    '@id': c.abs('/#website'),
    url: c.abs('/'),
    name: c.site.name,
    inLanguage: 'fr-FR',
    publisher: { '@id': c.orgId },
  };
}

function breadcrumbLd(c, crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((cr, i) => ({ '@type': 'ListItem', position: i + 1, name: cr.name, item: c.abs(cr.path) })),
  };
}

const STATUS_LD = {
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

// ---------------------------------------------------------------------------
// Gabarit des pages internes
// ---------------------------------------------------------------------------

const ICONS = {
  sessions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>',
  festival: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 16H3L12 3z"/><path d="M12 3v16"/><path d="M7 19l5-9 5 9"/></svg>',
  agenda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  soutien: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.5-9.5-9A5 5 0 0112 5a5 5 0 019.5 6c-2.5 4.5-9.5 9-9.5 9z"/></svg>',
};

function layout(c, page) {
  const { site, abs } = c;
  const url = abs(page.path);
  const image = page.image || site.defaultImage;
  const cur = (section) => (page.section === section ? ' aria-current="page"' : '');
  const act = (section) => (page.section === section ? ' active' : '');
  const crumbs = page.breadcrumbs || [];
  const ld = [...(page.jsonld || [])];
  if (crumbs.length) ld.push(breadcrumbLd(c, crumbs));
  const ldBlock = ld.length ? jsonLd({ '@context': 'https://schema.org', '@graph': ld }) : '';
  const breadcrumbHtml = crumbs.length ? `
            <nav class="breadcrumb" aria-label="Fil d'Ariane">
                <ol>
${crumbs.map((cr, i) => (i === crumbs.length - 1
    ? `                    <li><span aria-current="page">${esc(cr.name)}</span></li>`
    : `                    <li><a href="${cr.path}">${esc(cr.name)}</a></li>`)).join('\n')}
                </ol>
            </nav>` : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <!-- Page générée par scripts/generate.mjs depuis data/*.json — ne pas modifier à la main. -->
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}">
    <meta name="robots" content="${page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
${page.noindex ? '' : `    <link rel="canonical" href="${url}">\n`}    <meta property="og:type" content="${page.ogType || 'website'}">
    <meta property="og:site_name" content="${esc(site.name)}">
    <meta property="og:locale" content="${site.locale}">
    <meta property="og:title" content="${esc(page.ogTitle || page.title)}">
    <meta property="og:description" content="${esc(page.description)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${abs(image.src)}">
    <meta property="og:image:alt" content="${esc(image.alt)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(page.ogTitle || page.title)}">
    <meta name="twitter:description" content="${esc(page.description)}">
    <meta name="twitter:image" content="${abs(image.src)}">
    <link rel="icon" type="image/png" href="/assets/images/symbole_hoppy_music.png">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@700&family=Quattrocento+Sans:wght@400;700&family=Permanent+Marker&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/assets/css/site.css">
${ldBlock ? indent(ldBlock, 4) + '\n' : ''}</head>
<body>

    <nav class="nav scrolled" id="nav" aria-label="Navigation principale">
        <div class="nav-left">
            <a href="/sessions/" class="nav-link"${cur('sessions')}>Sessions</a>
            <a href="/festival/" class="nav-link"${cur('festival')}>Festival</a>
        </div>
        <a class="nav-center" href="/" aria-label="Hoppy Music — retour à l'accueil">
            <img src="/assets/images/symbole_hoppy_music.png" alt="" class="nav-logo">
        </a>
        <div class="nav-right">
            <a href="/agenda/" class="nav-link"${cur('agenda')}>Agenda</a>
            <a href="/infos-pratiques/" class="nav-link"${cur('infos')}>Infos pratiques</a>
        </div>
    </nav>

    <nav class="tabbar" aria-label="Navigation mobile">
        <div class="tabbar-inner">
            <a class="tab-item tab-home" href="/">
                <img src="/assets/images/symbole_hoppy_music.png" alt="">
                <span class="tab-label">Accueil</span>
            </a>
            <a class="tab-item${act('sessions')}" href="/sessions/"${cur('sessions')}>${ICONS.sessions}<span class="tab-label">Sessions</span></a>
            <a class="tab-item${act('festival')}" href="/festival/"${cur('festival')}>${ICONS.festival}<span class="tab-label">Festival</span></a>
            <a class="tab-item${act('agenda')}" href="/agenda/"${cur('agenda')}>${ICONS.agenda}<span class="tab-label">Agenda</span></a>
            <a class="tab-item" href="/#soutien">${ICONS.soutien}<span class="tab-label">Soutenir</span></a>
        </div>
    </nav>

    <main id="contenu" class="page-main">
        <header class="page-hero">
            <div class="page-hero-inner">${breadcrumbHtml}
                ${page.eyebrow ? `<p class="page-eyebrow">${esc(page.eyebrow)}</p>\n                ` : ''}<h1 class="page-title">${page.h1Html || esc(page.h1)}</h1>
                ${page.lead ? `<p class="page-lead">${page.lead}</p>` : ''}
            </div>
        </header>
${page.body}
    </main>

${footer(c)}

    <script src="/assets/js/site.js" defer></script>
</body>
</html>
`;
}

function footer(c) {
  const { site } = c;
  return `    <footer class="footer">
        <div class="footer-content">
            <div class="footer-col">
                <img src="/assets/images/hoppy-music-logo.svg" alt="Hoppy Music" class="footer-logo" width="549" height="275">
                <div class="footer-socials">
${site.socials.map(s => `                    <a href="${s.url}" target="_blank" rel="noopener" class="footer-social-link" aria-label="${esc(s.name)} de Hoppy Music (nouvel onglet)">${esc(s.short)}</a>`).join('\n')}
                </div>
            </div>
            <div class="footer-col">
                <h2 class="footer-heading">Liens</h2>
                <a href="/#sessions" class="footer-link">Sessions</a>
                <a href="/#festival" class="footer-link">Festival</a>
                <a href="/#histoire" class="footer-link">Histoire</a>
                <a href="/#soutien" class="footer-link">Soutenez-nous</a>
            </div>
            <div class="footer-col">
                <h2 class="footer-heading">Explorer</h2>
                <a href="/agenda/" class="footer-link">Agenda</a>
                <a href="/festival/" class="footer-link">Le festival</a>
                <a href="/sessions/" class="footer-link">Les Sessions</a>
                <a href="/infos-pratiques/" class="footer-link">Infos pratiques &amp; FAQ</a>
                <a href="/association/" class="footer-link">L'association</a>
            </div>
            <div class="footer-col">
                <h2 class="footer-heading">Contact</h2>
                <p style="margin-bottom: var(--space-md);">Louvres<br>Val d'Oise, 95380<br>France</p>
                <a href="/association/#contact" class="footer-link email-link">Nous écrire</a>
                <p class="footer-assoc" style="margin-top: var(--space-lg);">Un projet porté par l'association <a href="/association/">Culture Louvres et Alentours</a>.</p>
            </div>
        </div>
        <div class="footer-bottom">
            © ${parisParts(c.now).y} Hoppy Music — Louvres, Val d'Oise
        </div>
    </footer>`;
}

// ---------------------------------------------------------------------------
// Fragments réutilisables
// ---------------------------------------------------------------------------

function sessionCard(c, e, i, { forHub = false } = {}) {
  const active = isActive(e, c.now);
  const delay = i % 4 ? ` reveal-delay-${i % 4}` : '';
  const img = c.posterOrImage(e);
  const gallery = c.photos(e).length ? (e.gallery || e.id) : null;
  const hours = formatHours(e);
  const meta = `${formatDateShort(e)}${hours ? ', ' + hours : ''} — ${c.placeShort(e)}`;
  const text = `${esc(e.cardText || e.description)}${e.priceText ? ' ' + esc(e.priceText) + '.' : ''}`;
  const cta = c.ticketCta(e, 'session-card-cta', 'Réserver ma place →');
  const page = `<a href="${eventPath(e)}">${esc(c.linkLabel(e))} →</a>`;
  const photosAttrs = !forHub && gallery
    ? ` data-gallery="${esc(gallery)}" role="button" tabindex="0" aria-label="${esc(e.poster && c.photos(e).length === 1 ? `Agrandir l'affiche : ${c.plainName(e)}` : `Voir les photos : ${c.plainName(e)}`)}"`
    : '';
  const imgHtml = imgTag(img, `${e.poster ? 'class="poster-top" ' : ''}loading="lazy"`);
  const media = forHub
    ? `<a class="session-photos" href="${eventPath(e)}" tabindex="-1" aria-hidden="true">${imgHtml}</a>`
    : `<div class="session-photos"${photosAttrs}>\n        ${imgHtml}\n    </div>`;
  return `<article class="session-card${active ? ' upcoming' : ''}${forHub ? '' : ' reveal' + delay}"${!forHub && e.anchor ? ` id="${esc(e.anchor)}"` : ''}>
    ${media}
    <div class="session-card-content">
        <span class="hop-badge"><img src="/assets/images/symbole_hoppy_music.png" alt=""></span>
        <span class="session-badge-status">${esc(c.statusLabel(e))}</span>
        <h3 class="session-card-title">${forHub ? `<a href="${eventPath(e)}">${esc(e.kind === 'session' ? e.shortTitle : e.title)}</a>` : esc(e.shortTitle)}</h3>
        <p class="session-card-meta">${esc(meta)}</p>
        <p class="session-card-text">${text}${cta ? ' ' + cta : ''} ${page}</p>
    </div>
</article>`;
}

function eventListItem(c, e) {
  const img = c.posterOrImage(e);
  const hours = formatHours(e);
  return `<li class="event-list-item">
    ${imgTag(img, 'loading="lazy"')}
    <div>
        <p class="meta">${esc(c.statusLabel(e))}</p>
        <h3><a href="${eventPath(e)}">${esc(e.title)}</a></h3>
        <p class="meta">${esc(c.dateText(e))}${hours ? ' — ' + esc(hours) : ''}${e.venue ? ' · ' + esc(c.placeShort(e)) : ''}</p>
    </div>
</li>`;
}

function announcedItem(c, e) {
  return `<li class="event-list-item">
    ${imgTag(c.posterOrImage(e), 'loading="lazy"')}
    <div>
        <p class="meta">${e.kind === 'festival' ? `Festival — ${esc(e.shortTitle)}` : 'Session'}</p>
        <h3>${esc(e.title)}</h3>
        <p class="meta">${e.announcedYear ? `Annoncé pour ${e.announcedYear} — ` : ''}date à venir</p>
        <p>${esc(e.description || '')}</p>
    </div>
</li>`;
}

function socialSentence(c) {
  const links = c.site.socials.map(s => `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.name)}</a>`);
  return links.length > 1 ? `${links.slice(0, -1).join(', ')} et ${links[links.length - 1]}` : links[0];
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

function eventPage(c, e) {
  const t = temporalState(e, c.now);
  const fem = e.kind === 'session';
  const hub = fem ? { name: 'Sessions', path: '/sessions/' } : { name: 'Festival', path: '/festival/' };
  const crumbs = [{ name: 'Accueil', path: '/' }, hub, { name: fem ? `Session #${e.edition} — ${c.theme(e)}` : `Édition ${year(e)}`, path: eventPath(e) }];
  const img = c.posterOrImage(e);
  const hours = formatHours(e);

  const facts = [];
  facts.push(['Date', `${esc(c.dateText(e))}${hours ? ' — ' + esc(hours) : ''}${c.nightEnd(e) ? ' (fin dans la nuit)' : ''}`]);
  if (e.venue) facts.push(['Lieu', esc(c.venueLine(e))]);
  if (e.priceText || e.offers?.length) {
    const price = e.priceText || e.offers.map(o => `${o.label} : ${o.price === 0 ? 'gratuit' : o.price + ' €'}`).join(' · ');
    facts.push([t === 'past' ? 'Tarif pratiqué' : 'Tarifs', esc(price)]);
  }
  facts.push(['Billetterie', esc(c.ticketText(e))]);
  if (e.genres?.length) facts.push(['Genres', esc(e.genres.join(', '))]);
  if (e.practicalInfo?.access) facts.push(['Accès', esc(e.practicalInfo.access)]);
  if (e.practicalInfo?.agePolicy) facts.push(['Âge', esc(e.practicalInfo.agePolicy)]);
  if (e.practicalInfo?.accessibility) facts.push(['Accessibilité', esc(e.practicalInfo.accessibility)]);
  if (e.practicalInfo?.parking) facts.push(['Stationnement', esc(e.practicalInfo.parking)]);
  if (e.practicalInfo?.food) facts.push(['Restauration', esc(e.practicalInfo.food)]);
  facts.push(['Organisation', `<a href="/association/">Association Culture Louvres et Alentours</a>`]);

  const ctas = [];
  const ticket = c.ticketCta(e, 'btn-primary');
  if (ticket) ctas.push(ticket);
  if (t === 'past' || !ticket) ctas.push(`<a href="/agenda/" class="${ticket ? 'btn-secondary' : 'btn-primary'}">Prochaines dates</a>`);
  ctas.push(`<a href="${hub.path}" class="btn-secondary">${fem ? 'Toutes les Sessions' : 'Toutes les éditions'}</a>`);

  const blocks = [];
  if (e.performers?.length) {
    blocks.push(`<div class="festival-block">
    <h2 class="festival-block-title">${t === 'past' ? (fem ? 'Ils étaient sur scène' : `Ils étaient sur scène en ${year(e)}`) : 'Programmation'}</h2>
    <div class="lineup-grid">
${e.performers.map(p => `        <div class="lineup-item"><span class="lineup-name">${esc(p.name)}</span>${p.style ? `<span class="lineup-style">${esc(p.style)}</span>` : ''}</div>`).join('\n')}
    </div>
</div>`);
  } else if (e.poster) {
    blocks.push(`<div class="festival-block">
    <h2 class="festival-block-title">Programmation</h2>
    <p>${t === 'past' ? 'La programmation détaillée de cette édition figure sur l’affiche.' : 'La programmation détaillée sera publiée ici dès qu’elle sera confirmée.'}${e.genres?.length ? ` Genre${e.genres.length > 1 ? 's' : ''} : ${esc(e.genres.join(', '))}.` : ''}</p>
</div>`);
  }
  if (e.onsite?.length) {
    blocks.push(`<div class="festival-block">
    <h2 class="festival-block-title">${t === 'past' ? 'Sur place' : 'Sur place'}</h2>
    <div class="onsite-grid">
${e.onsite.map(o => `        <div class="onsite-item"><strong>${esc(o.label)}</strong>${esc(o.value)}</div>`).join('\n')}
    </div>${e.partners ? `\n    <p class="festival-partners" style="margin-top: var(--space-md);">${esc(e.partners)}</p>` : ''}
</div>`);
  }
  const gallery = (e.images || []);
  if (gallery.length) {
    blocks.push(`<div class="festival-block">
    <h2 class="festival-block-title">Photos</h2>
    <div class="page-gallery">
${gallery.map(p => `        <a href="${esc(p.src)}">${imgTag(p, 'loading="lazy"')}</a>`).join('\n')}
    </div>
</div>`);
  }

  const others = publishedEvents(c.events).filter(o => o.kind === e.kind && o.id !== e.id && hasPage(o)).reverse();
  if (others.length) {
    blocks.push(`<div class="festival-block">
    <h2 class="festival-block-title">${fem ? 'Les autres Sessions' : 'Les autres éditions'}</h2>
    <ul class="event-list">
${others.map(o => indent(eventListItem(c, o), 8)).join('\n')}
    </ul>
</div>`);
  }

  const body = `        <section class="page-section">
            <div class="page-section-inner">
                <div class="event-header">
                    ${imgTag(img, 'class="festival-poster" fetchpriority="high"')}
                    <div>
                        <p class="event-status${isActive(e, c.now) ? ' is-upcoming' : ''}">${esc(t === 'past' && e.status === 'scheduled' ? `Archive — ${c.statusLabel(e)}` : c.statusLabel(e))}</p>
                        <h2 class="visually-hidden">Informations pratiques</h2>
                        <ul class="event-facts">
${facts.map(([k, v]) => `                            <li><strong>${k}</strong><span>${v}</span></li>`).join('\n')}
                        </ul>
                        ${e.description ? `<p>${esc(e.description)}${t === 'past' && e.pastNote ? ' ' + esc(e.pastNote) : ''}</p>` : ''}
                        <div class="page-cta">
                            ${ctas.join('\n                            ')}
                        </div>
                    </div>
                </div>
            </div>
        </section>
        <section class="page-section">
            <div class="page-section-inner">
${indent(blocks.join('\n'), 16)}
            </div>
        </section>`;

  const dateShort = formatDateShort(e);
  const city = e.venue?.city || 'Louvres';
  const title = e.seoTitle || (fem
    ? `${c.plainName(e)} ${year(e)} à ${city} – ${dateShort.replace(/ \d{4}$/, '')}`
    : `Hoppy Music Festival ${year(e)} à ${city} – ${e.shortTitle}`);
  const description = t === 'past'
    ? `${fem ? `Retour sur la Hoppy Music Session #${e.edition} (${c.theme(e)})` : `Retour sur le Hoppy Music Festival ${year(e)}`}, le ${dateShort} à ${city} (${c.dept(e)}) : ${e.performers?.length ? 'programmation, ' : ''}lieu, infos et photos.`
    : `${c.plainName(e)} le ${dateShort} à ${city} (${c.dept(e)}) : programmation, horaires, lieu, tarifs et billetterie.`;

  return layout(c, {
    path: eventPath(e),
    section: fem ? 'sessions' : 'festival',
    title,
    description,
    image: img,
    eyebrow: fem ? `Hoppy Music Session #${e.edition} · ${year(e)}` : `Hoppy Music Festival · ${e.shortTitle}`,
    h1Html: esc(e.title).replace('Hoppy Music Session', 'Hoppy Music <span class="session-word">Session</span>'),
    lead: esc(c.leadParagraph(e)),
    breadcrumbs: crumbs,
    jsonld: [eventLd(c, e)],
    body,
  });
}

function festivalHub(c) {
  const editions = publishedEvents(c.events).filter(e => e.kind === 'festival' && hasPage(e)).reverse();
  const upcoming = editions.filter(e => isActive(e, c.now));
  const announced = unannouncedEvents(c.events, c.now).filter(e => e.kind === 'festival');
  const nextHtml = upcoming.length
    ? `<ul class="event-list">\n${upcoming.map(e => indent(eventListItem(c, e), 4)).join('\n')}\n</ul>`
    : announced.length
      ? `<ul class="event-list">\n${announced.map(e => indent(announcedItem(c, e), 4)).join('\n')}\n</ul>`
      : `<div class="empty-state"><p>La prochaine édition sera annoncée ici. Suivez-nous sur ${socialSentence(c)} pour être informé·e en premier.</p></div>`;
  const body = `        <section class="page-section">
            <div class="page-section-inner page-text">
                <p>Chaque année, le festival propose une journée entière dédiée à la musique locale et à la convivialité : une programmation d’artistes de la scène francilienne, des foodtrucks, des bières artisanales, un village d’artisans et des animations pour toute la famille. Les éditions passées se sont tenues à Louvres, en septembre.</p>
                <p>Le festival est complété tout au long de l’année par les <a href="/sessions/">Hoppy Music Sessions</a>, des soirées plus intimistes dans des lieux différents.</p>
            </div>
        </section>
        <section class="page-section">
            <div class="page-section-inner">
                <h2>Prochaine édition</h2>
${indent(nextHtml, 16)}
            </div>
        </section>
        <section class="page-section">
            <div class="page-section-inner">
                <h2>Les éditions</h2>
                <div class="sessions-grid">
${editions.map((e, i) => indent(sessionCard(c, e, i, { forHub: true }), 20)).join('\n')}
                </div>
            </div>
        </section>`;
  return layout(c, {
    path: '/festival/',
    section: 'festival',
    title: 'Hoppy Music Festival – Festival de musique à Louvres (Val-d’Oise)',
    description: 'Le Hoppy Music Festival, festival de musique annuel à Louvres (95) : artistes locaux, foodtrucks et bières artisanales. Éditions 2024 et 2026, prochaine édition en préparation.',
    image: c.site.defaultImage,
    eyebrow: 'Le grand rendez-vous annuel',
    h1: 'Hoppy Music Festival à Louvres (Val-d’Oise)',
    lead: 'Le Hoppy Music Festival est le rendez-vous annuel de Hoppy Music à Louvres, organisé par l’association Culture Louvres et Alentours.',
    breadcrumbs: [{ name: 'Accueil', path: '/' }, { name: 'Festival', path: '/festival/' }],
    body,
  });
}

function sessionsHub(c) {
  const sessions = publishedEvents(c.events).filter(e => e.kind === 'session' && hasPage(e));
  const upcoming = sessions.filter(e => isActive(e, c.now));
  const archives = sessions.filter(e => temporalState(e, c.now) === 'past').reverse();
  const notHappening = sessions.filter(e => !isActive(e, c.now) && temporalState(e, c.now) !== 'past');
  const nextHtml = upcoming.length
    ? `<ul class="event-list">\n${upcoming.map(e => indent(eventListItem(c, e), 4)).join('\n')}\n</ul>`
    : `<div class="empty-state"><p>Aucune Session n’est annoncée pour le moment. La prochaine sera publiée ici et sur nos réseaux, ${socialSentence(c)}.</p></div>`;
  const body = `        <section class="page-section">
            <div class="page-section-inner page-text">
                <p>Des soirées plus intimistes, dans des lieux qui changent à chaque fois : bar, brasserie, gymnase… Chaque Session a sa propre thématique, son ambiance et sa programmation, avec des artistes de la scène locale. Les conditions d’entrée (gratuité, tarif, réservation) sont propres à chaque Session et indiquées sur sa page.</p>
            </div>
        </section>
        <section class="page-section">
            <div class="page-section-inner">
                <h2>Prochaine Session</h2>
${indent(nextHtml, 16)}${notHappening.length ? `
                <h3>Annulée ou reportée</h3>
                <ul class="event-list">
${notHappening.map(e => indent(eventListItem(c, e), 20)).join('\n')}
                </ul>` : ''}
            </div>
        </section>
        <section class="page-section">
            <div class="page-section-inner">
                <h2>Les Sessions passées</h2>
                <div class="sessions-grid">
${archives.map((e, i) => indent(sessionCard(c, e, i, { forHub: true }), 20)).join('\n')}
                </div>
            </div>
        </section>`;
  return layout(c, {
    path: '/sessions/',
    section: 'sessions',
    title: 'Hoppy Music Sessions – Concerts à Louvres et dans le Val-d’Oise',
    description: 'Les Hoppy Music Sessions : soirées concerts intimistes à Louvres et alentours (95), chacune avec sa thématique — jazz, électro, roller… Programmations, dates et archives.',
    image: c.posterOrImage(archives[0] || sessions[0] || {}),
    eyebrow: `${sessions.length} Sessions depuis ${sessions[0] ? year(sessions[0]) : ''}`,
    h1Html: 'Hoppy Music <span class="session-word">Sessions</span> : concerts à Louvres et alentours',
    lead: 'Plusieurs fois par an, Hoppy Music organise des Sessions : des concerts dans des lieux différents du Val-d’Oise, portés par l’association Culture Louvres et Alentours.',
    breadcrumbs: [{ name: 'Accueil', path: '/' }, { name: 'Sessions', path: '/sessions/' }],
    body,
  });
}

function agendaPage(c) {
  const upcoming = upcomingEvents(c.events, c.now).filter(hasPage);
  const announced = unannouncedEvents(c.events, c.now);
  const cancelled = publishedEvents(c.events).filter(e => e.status === 'cancelled' && hasPage(e) && temporalState(e, c.now) !== 'past');
  const archives = pastEvents(c.events, c.now).filter(hasPage);
  let nextHtml = '';
  if (upcoming.length) nextHtml += `<ul class="event-list">\n${upcoming.map(e => indent(eventListItem(c, e), 4)).join('\n')}\n</ul>`;
  else nextHtml += `<div class="empty-state"><p>Aucune date n’est confirmée pour le moment. Les prochains concerts seront publiés ici dès leur confirmation — suivez-nous sur ${socialSentence(c)} pour ne rien manquer.</p></div>`;
  if (announced.length) nextHtml += `\n<h3>Annoncé, date à venir</h3>\n<ul class="event-list">\n${announced.map(e => indent(announcedItem(c, e), 4)).join('\n')}\n</ul>`;
  if (cancelled.length) nextHtml += `\n<h3>Annulé</h3>\n<ul class="event-list">\n${cancelled.map(e => indent(eventListItem(c, e), 4)).join('\n')}\n</ul>`;
  const body = `        <section class="page-section">
            <div class="page-section-inner">
                <h2>Prochains rendez-vous</h2>
${indent(nextHtml, 16)}
            </div>
        </section>
        <section class="page-section">
            <div class="page-section-inner">
                <h2>Archives</h2>
                <ul class="event-list">
${archives.map(e => indent(eventListItem(c, e), 20)).join('\n')}
                </ul>
            </div>
        </section>`;
  return layout(c, {
    path: '/agenda/',
    section: 'agenda',
    title: 'Agenda des concerts Hoppy Music à Louvres (95)',
    description: 'Prochains concerts et événements Hoppy Music à Louvres et dans le Val-d’Oise : festival, Sessions, dates confirmées et archives des éditions passées.',
    image: c.site.defaultImage,
    eyebrow: 'Agenda',
    h1: 'Agenda des concerts Hoppy Music',
    lead: 'Toutes les dates du Hoppy Music Festival et des Hoppy Music Sessions à Louvres et alentours. Seules les dates confirmées par l’association sont publiées.',
    breadcrumbs: [{ name: 'Accueil', path: '/' }, { name: 'Agenda', path: '/agenda/' }],
    body,
  });
}

function infosPage(c) {
  const published = publishedEvents(c.events).filter(hasPage);
  const upcoming = upcomingEvents(c.events, c.now).filter(hasPage);
  const announced = unannouncedEvents(c.events, c.now);
  const nextAnswer = upcoming.length
    ? `Le prochain rendez-vous confirmé est <a href="${eventPath(upcoming[0])}">${esc(upcoming[0].title)}</a>, le ${esc(formatDateLong(upcoming[0]))} à ${esc(upcoming[0].venue?.city || '')}. Toutes les dates sont sur l’<a href="/agenda/">agenda</a>.`
    : `Aucune date n’est confirmée pour le moment.${announced.length ? ` ${esc(announced[0].description)}` : ''} Les dates sont publiées sur l’<a href="/agenda/">agenda</a> dès leur confirmation.`;
  const priced = published.filter(e => e.priceText);
  const priceAnswer = `Les tarifs sont propres à chaque événement et indiqués sur sa page.${priced.length ? ' À titre d’exemple : ' + priced.map(e => `<a href="${eventPath(e)}">${esc(e.title)}</a> — ${esc(e.priceText.charAt(0).toLowerCase() + e.priceText.slice(1))}`).join(' ; ') + '.' : ''}`;
  const accessEvents = published.filter(e => e.practicalInfo?.access);
  const accessAnswer = `Cela dépend de l’événement.${accessEvents.length ? ' ' + accessEvents.map(e => `Pour <a href="${eventPath(e)}">${esc(e.title)}</a> : ${esc(e.practicalInfo.access.charAt(0).toLowerCase() + e.practicalInfo.access.slice(1))}.`).join(' ') : ''} Les conditions de chaque édition sont précisées sur sa page.`;

  const venues = new Map();
  for (const e of published) {
    if (!e.venue) continue;
    const key = `${e.venue.name || ''}|${e.venue.street || ''}|${e.venue.city}`;
    if (!venues.has(key)) venues.set(key, { line: c.venueLine(e), events: [] });
    venues.get(key).events.push(e);
  }

  const body = `        <section class="page-section">
            <div class="page-section-inner page-text">
                <h2>Organisation</h2>
                <p>Les événements Hoppy Music sont organisés par l’association <a href="/association/">Culture Louvres et Alentours</a>, basée à Louvres (95380, Val-d’Oise), et portés par des bénévoles.</p>
                <h2 style="margin-top: var(--space-xl);">Lieux des éditions</h2>
                <ul class="event-facts">
${[...venues.values()].map(v => `                    <li><strong>Lieu</strong><span>${esc(v.line)} — ${v.events.map(e => `<a href="${eventPath(e)}">${esc(e.title)}</a>`).join(', ')}</span></li>`).join('\n')}
                </ul>
                <p>L’adresse, les horaires et les conditions d’accès de chaque événement sont indiqués sur sa page. Les informations détaillées sur les transports, le stationnement et l’accessibilité PMR ne sont pas encore publiées : <a href="/association/#contact">contactez-nous</a> avant votre venue, nous vous répondrons.</p>
            </div>
        </section>
        <section class="page-section">
            <div class="page-section-inner page-text">
                <h2>Questions fréquentes</h2>
                <dl class="faq">
                    <dt>Qu’est-ce que Hoppy Music ?</dt>
                    <dd>Hoppy Music est un projet musical associatif né à Louvres, dans le Val-d’Oise. Porté par l’association Culture Louvres et Alentours, créée en ${c.site.organization.foundingYear}, il organise un festival annuel et des Sessions tout au long de l’année, avec des artistes locaux et des bières artisanales. « Hop » veut dire houblon en anglais.</dd>
                    <dt>Quelle différence entre le festival et les Sessions ?</dt>
                    <dd>Le <a href="/festival/">Hoppy Music Festival</a> est le grand rendez-vous annuel : une journée entière avec une programmation complète, des foodtrucks, des artisans et des animations. Les <a href="/sessions/">Hoppy Music Sessions</a> sont des soirées plus intimistes, dans un lieu et sur une thématique différents à chaque fois.</dd>
                    <dt>Quand a lieu le prochain événement ?</dt>
                    <dd>${nextAnswer}</dd>
                    <dt>Combien coûtent les événements ?</dt>
                    <dd>${priceAnswer}</dd>
                    <dt>Où acheter un billet ?</dt>
                    <dd>Lorsqu’une billetterie en ligne est ouverte, le lien de réservation (HelloAsso) figure sur la page de l’événement. Pour savoir si des places sont disponibles sur place, contactez-nous.</dd>
                    <dt>Peut-on arriver en cours de soirée ?</dt>
                    <dd>${accessAnswer}</dd>
                    <dt>Peut-on se restaurer sur place ?</dt>
                    <dd>Selon les éditions : foodtrucks, bières artisanales de la Brasserie d’Orville… Le détail figure dans la rubrique « Sur place » de chaque page d’événement.</dd>
                    <dt>Comment proposer un artiste, devenir bénévole ou nous soutenir ?</dt>
                    <dd>Écrivez-nous depuis la page <a href="/association/#contact">association</a> ou via ${socialSentence(c)}. Vous pouvez aussi soutenir l’association par un <a href="${c.site.organization.helloasso}" target="_blank" rel="noopener">don sur HelloAsso</a>.</dd>
                </dl>
            </div>
        </section>`;
  return layout(c, {
    path: '/infos-pratiques/',
    section: 'infos',
    title: 'Infos pratiques et FAQ – Hoppy Music, Louvres (95)',
    description: 'Infos pratiques Hoppy Music : organisation, lieux des concerts à Louvres et Écouen, tarifs, billetterie, prochain événement et réponses aux questions fréquentes.',
    image: c.site.defaultImage,
    eyebrow: 'Infos pratiques',
    h1: 'Infos pratiques et questions fréquentes',
    lead: 'Tout ce qu’il faut savoir avant de venir à un événement Hoppy Music. Les informations propres à chaque édition (horaires, tarifs, accès) sont sur la page de l’événement.',
    breadcrumbs: [{ name: 'Accueil', path: '/' }, { name: 'Infos pratiques', path: '/infos-pratiques/' }],
    body,
  });
}

function associationPage(c) {
  const body = `        <section class="page-section">
            <div class="page-section-inner page-text">
                <h2>Notre histoire</h2>
                <p>En 2023, une bande de passionnés de musique, de bière artisanale et de valeurs communes se rencontre à Louvres. Très vite, l’envie de créer quelque chose ensemble prend forme : une association culturelle et collaborative, tournée vers le partage et l’énergie locale — Culture Louvres et Alentours voit le jour.</p>
                <p>De cette rencontre naît une idée simple : conjuguer nos deux passions. <em>Hop</em> veut dire houblon en anglais — alors on a choisi de servir une bonne dose de musique houblonnée. Le <a href="/festival/">Hoppy Music Festival</a> est né, bientôt rejoint par les <a href="/sessions/">Hoppy Music Sessions</a>, des rendez-vous plus intimistes tout au long de l’année.</p>
                <p>Notre ambition : revenir chaque année en grandissant, tisser du lien social sur notre territoire, et faire vivre une scène culturelle locale, bienveillante et éco-responsable.</p>${c.site.organization.website ? `
                <p>Retrouvez l’ensemble des activités de l’association sur son site : <a href="${c.site.organization.website}">culturelouvresetalentours.fr</a>.</p>` : ''}
            </div>
        </section>
        <section class="page-section" id="soutenir">
            <div class="page-section-inner page-text">
                <h2>Nous soutenir</h2>
                <p>Hoppy Music est une aventure collective portée par des bénévoles. Votre soutien nous permet de continuer à faire vivre la scène locale et à promouvoir les artistes émergents.</p>
                <div class="page-cta">
                    <a href="${c.site.organization.helloasso}" target="_blank" rel="noopener" class="btn-primary">Faire un don</a>
                </div>
            </div>
        </section>
        <section class="page-section" id="contact">
            <div class="page-section-inner page-text">
                <h2>Nous contacter</h2>
                <p>Une question, une envie de collab, un artiste à nous conseiller, l’envie de devenir bénévole ou juste de dire bonjour ? Toute l’équipe Hoppy Music sera ravie de vous répondre. Retrouvez-nous aussi sur ${socialSentence(c)}.</p>
                <div class="page-cta">
                    <a href="#contact" class="btn-primary email-link">Nous écrire</a>
                </div>
            </div>
        </section>`;
  return layout(c, {
    path: '/association/',
    section: 'association',
    title: 'Culture Louvres et Alentours – L’association derrière Hoppy Music',
    description: 'Culture Louvres et Alentours, association créée en 2023 à Louvres (95), organise le Hoppy Music Festival et les Hoppy Music Sessions. Histoire, soutien et contact.',
    image: { src: '/assets/images/events/session-2026-roller/6.jpg', alt: 'L’équipe Hoppy Music' },
    eyebrow: 'L’association',
    h1: 'Culture Louvres et Alentours, l’association derrière Hoppy Music',
    lead: 'Association culturelle et collaborative née à Louvres (Val-d’Oise) en 2023, Culture Louvres et Alentours porte le projet Hoppy Music : un festival et des Sessions qui font vivre la scène musicale locale.',
    breadcrumbs: [{ name: 'Accueil', path: '/' }, { name: 'L’association', path: '/association/' }],
    jsonld: [organizationLd(c)],
    body,
  });
}

function notFoundPage(c) {
  const body = `        <section class="page-section">
            <div class="page-section-inner page-text">
                <p>Cette page n’existe pas ou a été déplacée. Voici où retrouver nos événements :</p>
                <div class="page-cta">
                    <a href="/" class="btn-primary">Accueil</a>
                    <a href="/agenda/" class="btn-secondary">Agenda</a>
                    <a href="/sessions/" class="btn-secondary">Sessions</a>
                    <a href="/festival/" class="btn-secondary">Festival</a>
                </div>
            </div>
        </section>`;
  return layout(c, {
    path: '/404.html',
    noindex: true,
    title: 'Page introuvable – Hoppy Music',
    description: 'Cette page est introuvable.',
    h1: 'Page introuvable',
    body,
  });
}

// ---------------------------------------------------------------------------
// Régions générées de l'accueil (index.html)
// ---------------------------------------------------------------------------

function homeRegions(c) {
  const { site, abs } = c;
  const upcoming = upcomingEvents(c.events, c.now).filter(hasPage);
  const announced = unannouncedEvents(c.events, c.now);
  const sessions = publishedEvents(c.events).filter(e => e.kind === 'session' && hasPage(e));
  const festivals = publishedEvents(c.events).filter(e => e.kind === 'festival' && hasPage(e));
  const regions = {};

  // --- <head> -------------------------------------------------------------
  const title = 'Hoppy Music – Festival et concerts à Louvres (95)';
  const description = 'Découvrez le Hoppy Music Festival et ses Sessions musicales à Louvres et dans le Val-d’Oise : concerts, programmation, dates, tarifs et billetterie.';
  regions.head = indent(`<title>${title}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="author" content="Hoppy Music — Culture Louvres et Alentours">
<link rel="canonical" href="${abs('/')}">

<!-- Open Graph -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="${site.name}">
<meta property="og:locale" content="${site.locale}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${abs('/')}">
<meta property="og:image" content="${abs(site.defaultImage.src)}">
<meta property="og:image:alt" content="${esc(site.defaultImage.alt)}">

<!-- Twitter Card -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${abs(site.defaultImage.src)}">

<!-- Données structurées (générées : association + site) -->
${jsonLd({ '@context': 'https://schema.org', '@graph': [organizationLd(c), websiteLd(c)] })}`, 4);

  // --- Hero : prochain rendez-vous ------------------------------------------
  const next = upcoming[0];
  let heroNext;
  if (next) {
    const ongoing = temporalState(next, c.now) === 'ongoing';
    const ticket = c.ticketCta(next, 'hero-next', '');
    heroNext = `<p class="hero-next-info">
    <span class="hero-next-tag">${ongoing ? 'En ce moment' : 'Prochain rendez-vous'}</span><br>
    <span class="hero-next-title">${esc(c.plainName(next))} — ${esc(formatDateShort(next))}</span>
</p>
${ticket ? ticket.replace('></a>', '><span class="hero-next-title">Billetterie</span></a>') : `<a href="${eventPath(next)}" class="hero-next"><span class="hero-next-title">Toutes les infos</span></a>`}`;
  } else {
    const a = announced[0];
    heroNext = `<p class="hero-next-info">
    <span class="hero-next-tag">Prochain rendez-vous</span><br>
    <span class="hero-next-title">${a ? `${esc(a.title)} — date à venir` : 'Programmation à venir'}</span>
</p>
<a href="/agenda/" class="hero-next"><span class="hero-next-title">Agenda &amp; archives</span></a>`;
  }
  regions['hero-next'] = indent(heroNext, 12);

  // --- À la une -------------------------------------------------------------
  const lastSession = pastEvents(c.events, c.now).find(e => e.kind === 'session' && hasPage(e) && e.status !== 'cancelled');
  const featured = next || lastSession;
  if (featured) {
    const isPast = temporalState(featured, c.now) === 'past';
    const img = c.posterOrImage(featured);
    const tag = isPast
      ? `Dernière ${featured.kind === 'session' ? 'Session' : 'édition'} — merci à tous !`
      : `${temporalState(featured, c.now) === 'ongoing' ? 'En ce moment' : 'Prochain rendez-vous'} — ${featured.kind === 'session' ? 'Session #' + featured.edition : 'Festival ' + featured.shortTitle}`;
    const desc = featured.description || '';
    const text = isPast
      ? `${featured.kind === 'session' ? `La Session #${featured.edition}` : `Le festival ${year(featured)}`} s’est tenu${featured.kind === 'session' ? 'e' : ''} le ${esc(formatDateLong(featured))} à ${esc(featured.venue?.city || '')} : ${esc(desc.charAt(0).toLowerCase() + desc.slice(1))}`
      : esc(desc);
    const infos = [`<li>📅 ${esc(c.dateLine(featured))}</li>`];
    if (featured.priceText) infos.push(`<li>🎟️ ${isPast ? 'Tarif pratiqué : ' + esc(featured.priceText.charAt(0).toLowerCase() + featured.priceText.slice(1)) : esc(featured.priceText)}</li>`);
    if (featured.venue) infos.push(`<li>📍 ${esc(c.venueLine(featured))}</li>`);
    const ctas = [];
    const ticket = c.ticketCta(featured, 'btn-primary');
    if (ticket) ctas.push(ticket);
    ctas.push(`<a href="${eventPath(featured)}" class="${ticket ? 'btn-secondary' : 'btn-primary'}">${esc(isPast ? c.linkLabel(featured) : 'Toutes les infos')}</a>`);
    ctas.push(isPast ? '<a href="/agenda/" class="btn-secondary">Prochaines dates</a>' : '<a href="#sessions" class="btn-secondary">Les Sessions</a>');
    const note = isPast
      ? `\n            <p class="festival-next-note">Prochaine programmation à venir : suivez-nous sur ${socialSentence(c)} ou consultez l’<a href="/agenda/">agenda</a>.</p>`
      : '';
    regions.featured = indent(`<section class="festival-section section-shadow-top section-shadow-bottom" id="a-la-une">
    <div class="festival-wrap">
        <div class="festival-header">
            ${imgTag(img, 'class="festival-poster reveal"')}
            <div class="reveal reveal-delay-1">
                <p class="festival-edition-tag">${esc(tag)}</p>
                <h2>${c.headingHtml(featured)}</h2>
                <p>${text}</p>
                <ul class="festival-infos">
                    ${infos.join('\n                    ')}
                </ul>
                <div class="festival-cta">
                    ${ctas.join('\n                    ')}
                </div>${note.replace(/\n {12}/, '\n                ')}
            </div>
        </div>
    </div>
</section>`, 4);
  } else {
    regions.featured = '';
  }

  // --- Concept : métas des cartes --------------------------------------------
  const nextSession = upcoming.find(e => e.kind === 'session');
  const pastSessionCount = sessions.filter(e => temporalState(e, c.now) === 'past').length;
  regions['concept-session'] = nextSession
    ? `<a class="concept-meta" href="${eventPath(nextSession)}">Prochaine : ${esc(nextSession.shortTitle)} — ${esc(formatDateShort(nextSession))}</a>`
    : `<a class="concept-meta" href="/sessions/">${pastSessionCount} Sessions depuis ${sessions[0] ? year(sessions[0]) : ''} — prochaine date à venir</a>`;
  const nextFestival = upcoming.find(e => e.kind === 'festival');
  const announcedFestival = announced.find(e => e.kind === 'festival');
  const pastFestivalCount = festivals.filter(e => temporalState(e, c.now) === 'past').length;
  regions['concept-festival'] = nextFestival
    ? `<a class="concept-meta" href="${eventPath(nextFestival)}">Prochaine édition : ${esc(formatDateShort(nextFestival))}</a>`
    : `<a class="concept-meta" href="/festival/">${pastFestivalCount} édition${pastFestivalCount > 1 ? 's' : ''}${announcedFestival?.announcedYear ? ` — rendez-vous en ${announcedFestival.announcedYear}` : ''}</a>`;

  // --- Section festival ----------------------------------------------------
  const currentFestival = festivals.find(e => isActive(e, c.now)) || [...festivals].reverse().find(e => temporalState(e, c.now) === 'past' && e.status !== 'cancelled');
  if (currentFestival) {
    const f = currentFestival;
    const isPast = temporalState(f, c.now) === 'past';
    const y = year(f);
    const ticket = c.ticketCta(f, 'btn-primary');
    const ctas = isPast
      ? ['<a href="#soutien" class="btn-primary">Soutenir le festival</a>', `<a href="${eventPath(f)}" class="btn-secondary">${esc(c.linkLabel(f))}</a>`]
      : [ticket, `<a href="${eventPath(f)}" class="${ticket ? 'btn-secondary' : 'btn-primary'}">Toutes les infos</a>`].filter(Boolean);
    const infos = [`<li>📅 ${esc(c.dateLine(f))}</li>`];
    if (f.venue) infos.push(`<li>📍 ${esc(c.venueLine(f))}</li>`);
    let html = `<div class="festival-header">
    ${imgTag(c.posterOrImage(f), 'class="festival-poster reveal" loading="lazy"')}
    <div class="reveal reveal-delay-1">
        <p class="festival-edition-tag">${esc(isPast ? `${f.shortTitle} — merci à tous !` : `${f.shortTitle} — ${formatDateShort(f)}`)}</p>
        <h2>Hoppy Music Festival</h2>
        <p>${esc(f.description)}${isPast && f.pastNote ? ' ' + esc(f.pastNote) : ''}</p>
        <ul class="festival-infos">
            ${infos.join('\n            ')}
        </ul>
        <div class="festival-cta">
            ${ctas.join('\n            ')}
        </div>
    </div>
</div>`;
    if (f.performers?.length) {
      html += `

<div class="festival-block reveal">
    <h3>${isPast ? `Ils étaient sur scène en ${y}` : `Programmation ${y}`}</h3>
    <div class="lineup-grid">
${f.performers.map(p => `        <div class="lineup-item"><span class="lineup-name">${esc(p.name)}</span>${p.style ? `<span class="lineup-style">${esc(p.style)}</span>` : ''}</div>`).join('\n')}
    </div>
</div>`;
    }
    if (f.onsite?.length) {
      html += `

<div class="festival-block reveal">
    <h3>Sur place en ${y}</h3>
    <div class="onsite-grid">
${f.onsite.map(o => `        <div class="onsite-item"><strong>${esc(o.label)}</strong>${esc(o.value)}</div>`).join('\n')}
    </div>${f.partners ? `\n    <p class="festival-partners" style="margin-top: var(--space-md);">${esc(f.partners)}</p>` : ''}
</div>`;
    }
    regions['festival-main'] = indent(html, 12);
    const previous = festivals.filter(e => e.id !== f.id && temporalState(e, c.now) === 'past').reverse();
    regions['festival-past'] = previous.length ? indent(`<div class="festival-past">
    <h3>${previous.length > 1 ? 'Éditions précédentes' : 'Édition précédente'}</h3>
${previous.map(p => `    <div class="past-card reveal">
        ${imgTag(c.posterOrImage(p), 'loading="lazy"')}
        <div>
            <h4>Hoppy Music Festival — ${esc(p.shortTitle)}</h4>
            <p>${esc(formatDateShort(p))}, ${esc(p.venue?.city || '')}. ${esc(p.cardText || p.description)} <a href="${eventPath(p)}">${esc(c.linkLabel(p))} →</a></p>
        </div>
    </div>`).join('\n')}
</div>`, 12) : '';
  }

  // --- Sessions ------------------------------------------------------------
  const hasUpcomingSession = sessions.some(e => isActive(e, c.now));
  regions['sessions-intro'] = `<p>Des rendez-vous plus fréquents, plus intimistes, toujours dans un lieu et sur une thématique différente. ${hasUpcomingSession ? 'Voici les éditions passées — et celle à venir.' : 'Voici les éditions passées — la prochaine sera annoncée ici.'}</p>`;
  regions['sessions-grid'] = indent(sessions.map((e, i) => sessionCard(c, e, i)).join('\n\n'), 16);

  const galleries = {};
  for (const e of sessions) {
    const p = c.photos(e);
    if (p.length) galleries[e.gallery || e.id] = p.map(x => ({ src: x.src, alt: x.alt }));
  }
  regions.galleries = JSON.stringify(galleries, null, 4).replace(/</g, '\\u003c').replace(/\n/g, '\n        ');

  return regions;
}

export function applyRegions(html, regions) {
  let out = html;
  for (const [name, content] of Object.entries(regions)) {
    const htmlRe = new RegExp(`(<!-- gen:${name} -->)([\\s\\S]*?)(<!-- /gen:${name} -->)`);
    const jsRe = new RegExp(`(/\\* gen:${name} \\*/)([\\s\\S]*?)(/\\* /gen:${name} \\*/)`);
    if (htmlRe.test(out)) {
      out = out.replace(htmlRe, (m, open, body, close) => {
        const inline = !body.includes('\n');
        if (inline) return `${open}${content}${close}`;
        const closeIndent = /\n([ \t]*)$/.exec(body)?.[1] ?? '';
        return `${open}\n${content}${content ? '\n' : ''}${closeIndent}${close}`;
      });
    } else if (jsRe.test(out)) {
      out = out.replace(jsRe, (m, open, body, close) => `${open}${content}${close}`);
    } else {
      throw new Error(`Région « ${name} » introuvable dans index.html`);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Fichiers techniques
// ---------------------------------------------------------------------------

function sitemap(c, pages) {
  const urls = pages.map(p => `  <url>\n    <loc>${c.abs(p.path)}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Généré par scripts/generate.mjs — ne pas modifier à la main. -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function robots(c) {
  // Politique inchangée : tous les robots sont autorisés (aucune règle
  // spécifique GPTBot/entraînement n'a été décidée par l'association).
  return `User-agent: *\nAllow: /\n\nSitemap: ${c.abs('/sitemap.xml')}\n`;
}

function llms(c) {
  const upcoming = upcomingEvents(c.events, c.now).filter(hasPage);
  const announced = unannouncedEvents(c.events, c.now);
  const archives = pastEvents(c.events, c.now).filter(hasPage);
  const line = e => `- [${e.title}](${c.abs(eventPath(e))}) : ${c.dateText(e)}${formatHours(e) ? ', ' + formatHours(e) : ''}${e.venue ? ', ' + c.venueLine(e) : ''}`;
  return `# Hoppy Music

> Hoppy Music est un projet musical associatif à Louvres (95380, Val-d'Oise, Île-de-France), porté par l'association Culture Louvres et Alentours. Il organise le Hoppy Music Festival (annuel) et les Hoppy Music Sessions (soirées concerts thématiques tout au long de l'année).

Ce fichier est généré automatiquement depuis les mêmes données que le site. Seules les dates confirmées par l'association sont listées ; un événement passé n'est jamais présenté comme à venir.

## Prochains rendez-vous

${upcoming.length ? upcoming.map(line).join('\n') : '- Aucune date confirmée pour le moment.'}
${announced.map(e => `- ${e.title} : ${e.announcedYear ? `annoncé pour ${e.announcedYear}, ` : ''}date non annoncée.`).join('\n')}

## Pages principales

- [Accueil](${c.abs('/')})
- [Agenda](${c.abs('/agenda/')})
- [Hoppy Music Festival](${c.abs('/festival/')})
- [Hoppy Music Sessions](${c.abs('/sessions/')})
- [Infos pratiques et FAQ](${c.abs('/infos-pratiques/')})
- [Association Culture Louvres et Alentours](${c.abs('/association/')})

## Archives

${archives.map(line).join('\n')}
`;
}

// ---------------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------------

export function loadData(root = ROOT) {
  const site = JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8'));
  const { events } = JSON.parse(readFileSync(join(root, 'data/events.json'), 'utf8'));
  return { site, events };
}

/**
 * Construit le site en mémoire. Retourne une Map chemin relatif → contenu.
 * @param {{ now: number, site?: object, events?: object[], indexHtml?: string }} options
 */
export function build({ now, site, events, indexHtml } = {}) {
  if (typeof now !== 'number' || Number.isNaN(now)) throw new Error('build() exige une horloge `now` (timestamp ms)');
  if (!site || !events) ({ site, events } = { ...loadData(), ...(site ? { site } : {}), ...(events ? { events } : {}) });
  const errors = validateEvents(events);
  if (errors.length) throw new Error('Données invalides :\n - ' + errors.join('\n - '));

  const c = ctx(site, events, now);
  const files = new Map();
  const index = indexHtml ?? readFileSync(join(ROOT, 'index.html'), 'utf8');
  files.set('index.html', applyRegions(index, homeRegions(c)));

  // Styles partagés : styles de l'accueil (source unique) + styles des pages internes
  const style = /<style>([\s\S]*?)<\/style>/.exec(index)[1]
    .replace(/url\('assets\//g, "url('/assets/")
    .replace(/^ {8}/gm, '');
  const pagesCss = readFileSync(join(ROOT, 'scripts/templates/pages.css'), 'utf8');
  files.set('assets/css/site.css', `/* FICHIER GÉNÉRÉ par scripts/generate.mjs à partir des styles de index.html et de scripts/templates/pages.css — ne pas modifier à la main. */\n${style.trim()}\n\n${pagesCss}`);

  const day = ms => parisDateString(ms);
  const siteUpdated = toInstant(site.updatedAt);
  const allLastmod = Math.max(siteUpdated, ...publishedEvents(events).map(e => lastModified(e, now)));
  const pages = [{ path: '/', lastmod: day(allLastmod) }];

  files.set('agenda/index.html', agendaPage(c));
  pages.push({ path: '/agenda/', lastmod: day(allLastmod) });
  files.set('festival/index.html', festivalHub(c));
  pages.push({ path: '/festival/', lastmod: day(Math.max(siteUpdated, ...events.filter(e => e.kind === 'festival' && e.publication === 'published').map(e => lastModified(e, now)))) });
  files.set('sessions/index.html', sessionsHub(c));
  pages.push({ path: '/sessions/', lastmod: day(Math.max(siteUpdated, ...events.filter(e => e.kind === 'session' && e.publication === 'published').map(e => lastModified(e, now)))) });

  for (const e of publishedEvents(events).filter(hasPage)) {
    files.set(eventPath(e).slice(1) + 'index.html', eventPage(c, e));
    pages.push({ path: eventPath(e), lastmod: day(lastModified(e, now)) });
  }
  files.set('infos-pratiques/index.html', infosPage(c));
  pages.push({ path: '/infos-pratiques/', lastmod: day(allLastmod) });
  files.set('association/index.html', associationPage(c));
  pages.push({ path: '/association/', lastmod: day(siteUpdated) });
  files.set('404.html', notFoundPage(c));

  files.set('sitemap.xml', sitemap(c, pages));
  files.set('robots.txt', robots(c));
  files.set('llms.txt', llms(c));
  return files;
}

function parseNow(argv) {
  const arg = argv.find(a => a.startsWith('--now='));
  const raw = arg ? arg.slice(6) : process.env.HOPPY_NOW;
  if (!raw) return Date.now();
  const t = Date.parse(raw);
  if (Number.isNaN(t)) throw new Error(`--now invalide : ${raw}`);
  return t;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  const files = build({ now: parseNow(argv) });
  const stale = [];
  for (const [rel, content] of files) {
    const target = join(ROOT, rel);
    const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (current === content) continue;
    if (check) { stale.push(rel); continue; }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    console.log(`écrit  ${rel}`);
  }
  if (check) {
    if (stale.length) {
      console.error(`Fichiers générés obsolètes (lancer node scripts/generate.mjs) :\n - ${stale.join('\n - ')}`);
      process.exit(1);
    }
    console.log('Fichiers générés à jour.');
  }
}
