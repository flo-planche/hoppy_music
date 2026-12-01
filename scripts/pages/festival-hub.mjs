// Hub du festival (/festival/).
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

export function festivalHub(c) {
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


export function render(c) {
  return [{ file: 'festival/index.html', path: '/festival/', html: festivalHub(c) }];
}
