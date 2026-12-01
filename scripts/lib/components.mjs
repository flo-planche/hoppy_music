// Fragments HTML réutilisables (cartes, listes).
/* eslint-disable no-unused-vars */
import {
  validateEvents, publishedEvents, upcomingEvents, pastEvents, unannouncedEvents,
  temporalState, ticketState, isActive, hasPage, eventPath, endInstant, startInstant,
  lastModified, formatDateLong, formatDateShort, formatHours, formatTime, hasTime,
  endsNextDay, capitalize, year, toInstant, parisDateString, parisParts,
} from './events.mjs';
import { esc, jsonLd, indent, imageSize, imgTag } from './html.mjs';
import { ctx } from './context.mjs';
import { organizationLd, websiteLd, breadcrumbLd, eventLd, STATUS_LD } from './jsonld.mjs';
import { layout, footer, ICONS } from './layout.mjs';

export function sessionCard(c, e, i, { forHub = false } = {}) {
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

export function eventListItem(c, e) {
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

export function announcedItem(c, e) {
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

export function socialSentence(c) {
  const links = c.site.socials.map(s => `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.name)}</a>`);
  return links.length > 1 ? `${links.slice(0, -1).join(', ')} et ${links[links.length - 1]}` : links[0];
}
