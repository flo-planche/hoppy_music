// Fichiers techniques : sitemap.xml, robots.txt, llms.txt.
import {
  publishedEvents, upcomingEvents, pastEvents, unannouncedEvents, hasPage, eventPath, formatHours,
} from './events.mjs';

export function sitemap(c, pages) {
  const urls = pages.map(p => `  <url>\n    <loc>${c.abs(p.path)}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Généré par scripts/generate.mjs — ne pas modifier à la main. -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function robots(c) {
  // Politique inchangée : tous les robots sont autorisés (aucune règle
  // spécifique GPTBot/entraînement n'a été décidée par l'association).
  return `User-agent: *\nAllow: /\n\nSitemap: ${c.abs('/sitemap.xml')}\n`;
}

export function llms(c) {
  const upcoming = upcomingEvents(c.events, c.now).filter(hasPage);
  const announced = unannouncedEvents(c.events, c.now);
  const archives = pastEvents(c.events, c.now).filter(hasPage);
  const line = e => `- [${e.title}](${c.abs(eventPath(e))}) : ${c.dateText(e)}${formatHours(e) ? ', ' + formatHours(e) : ''}${e.venue ? ', ' + c.venueLine(e) : ''}`;
  return `# Hoppy Music

> Hoppy Music est un projet musical associatif à Louvres (95380, Val-d'Oise, Île-de-France), porté par l'association Culture Louvres et Alentours. Il organise le Hoppy Music Festival (annuel) et les Hoppy Music Sessions (soirées concerts thématiques tout au long de l'année).

Ce fichier est généré automatiquement depuis les mêmes données que le site. Seules les dates confirmées par l'association sont listées ; un événement passé n'est jamais présenté comme à venir.

## Prochains rendez-vous

${upcoming.length ? upcoming.map(line).join('\n') : '- Aucune date confirmée pour le moment.'}
${announced.map(e => `- ${e.title} : ${e.announcedYear ? `annoncé pour ${e.announcedYear}, ` : ''}date non annoncée.`).join('\n')}

## Pages principales

- [Accueil](${c.abs('/')})
- [Agenda](${c.abs('/agenda/')})
- [Hoppy Music Festival](${c.abs('/festival/')})
- [Hoppy Music Sessions](${c.abs('/sessions/')})
- [Infos pratiques et FAQ](${c.abs('/infos-pratiques/')})
- [Association Culture Louvres et Alentours](${c.abs('/association/')})

## Archives

${archives.map(line).join('\n')}
`;
}

// ---------------------------------------------------------------------------
// Construction
