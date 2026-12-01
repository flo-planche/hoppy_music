// Agenda (/agenda/).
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

export function agendaPage(c) {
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


export function render(c) {
  return [{ file: 'agenda/index.html', path: '/agenda/', html: agendaPage(c) }];
}
