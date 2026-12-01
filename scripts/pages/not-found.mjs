// Page 404 (servie par Vercel pour toute URL inconnue).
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

export function notFoundPage(c) {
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


export function render(c) {
  return [{ file: '404.html', path: null, html: notFoundPage(c) }];
}
