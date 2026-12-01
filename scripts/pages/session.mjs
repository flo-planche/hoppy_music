// Page détail d'une Hoppy Music Session (/sessions/<slug>/).
/* eslint-disable no-unused-vars */
import {
  validateEvents, publishedEvents, upcomingEvents, pastEvents, unannouncedEvents,
  temporalState, ticketState, isActive, hasPage, eventPath, endInstant, startInstant,
  lastModified, formatDateLong, formatDateShort, formatHours, formatTime, hasTime,
  endsNextDay, capitalize, year, toInstant, parisDateString, parisParts,
} from '../lib/events.mjs';
import { esc, jsonLd, indent, imageSize, imgTag } from '../lib/html.mjs';
import { ctx } from '../lib/context.mjs';
import { organizationLd, websiteLd, breadcrumbLd, eventLd, STATUS_LD } from '../lib/jsonld.mjs';
import { layout, footer, ICONS } from '../lib/layout.mjs';
import { sessionCard, eventListItem, announcedItem, socialSentence } from '../lib/components.mjs';

export function sessionPage(c, e) {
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


/** @returns {{file: string, path: string, html: string, event: object}[]} */
export function render(c) {
  return publishedEvents(c.events).filter(e => hasPage(e) && e.kind === 'session')
    .map(e => ({ file: eventPath(e).slice(1) + 'index.html', path: eventPath(e), html: sessionPage(c, e), event: e }));
}
