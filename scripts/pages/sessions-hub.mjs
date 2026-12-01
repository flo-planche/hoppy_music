// Hub des Sessions (/sessions/).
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

export function sessionsHub(c) {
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


export function render(c) {
  return [{ file: 'sessions/index.html', path: '/sessions/', html: sessionsHub(c) }];
}
