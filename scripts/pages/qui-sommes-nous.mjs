// Qui sommes-nous / association.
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

export function associationPage(c) {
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


export function render(c) {
  return [{ file: 'association/index.html', path: '/association/', html: associationPage(c), lastmod: 'site' }];
}
