// Gabarit commun des pages internes (head, nav, tab bar, footer).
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
import { sessionCard, eventListItem, announcedItem, socialSentence } from './components.mjs';

export const ICONS = {
  sessions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>',
  festival: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 16H3L12 3z"/><path d="M12 3v16"/><path d="M7 19l5-9 5 9"/></svg>',
  agenda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  soutien: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.5-9.5-9A5 5 0 0112 5a5 5 0 019.5 6c-2.5 4.5-9.5 9-9.5 9z"/></svg>',
};

export function layout(c, page) {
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

export function footer(c) {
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
