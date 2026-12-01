// Infos pratiques et FAQ (/infos-pratiques/).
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

export function infosPage(c) {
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


export function render(c) {
  return [{ file: 'infos-pratiques/index.html', path: '/infos-pratiques/', html: infosPage(c) }];
}
