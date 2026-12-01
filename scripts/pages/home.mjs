// Accueil (/). Gabarit : scripts/templates/home.html (régions <!-- gen:x --> remplies ici).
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

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../lib/paths.mjs';

export function homeRegions(c) {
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


export function render(c) {
  const template = readFileSync(join(ROOT, 'scripts/templates/home.html'), 'utf8');
  return [{ file: 'index.html', path: '/', html: applyRegions(template, homeRegions(c)) }];
}
