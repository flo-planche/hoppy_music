// Fichiers techniques : sitemap.xml, robots.txt, llms.txt (servis par src/pages/*.ts).
import { listFr } from './text.mjs';
import { hasPage, eventPath, formatHours, lastModified, toInstant, parisDateString } from './events.mjs';

/**
 * Registre des pages hors événements, dans l'ordre du sitemap.
 * `lastmod` : 'all' (dernier changement de tout événement), 'festival', 'session' ou 'site' (data/site.json).
 * Toute nouvelle page indexable doit être ajoutée ici (le test de build le vérifie).
 */
export const STATIC_PAGES = [
  { path: '/', lastmod: 'all' },
  { path: '/agenda/', lastmod: 'all' },
  { path: '/festival/', lastmod: 'festival' },
  { path: '/sessions/', lastmod: 'session' },
  // … pages d'événements insérées ici (ordre chronologique)
  { path: '/infos-pratiques/', lastmod: 'all' },
  { path: '/qui-sommes-nous/', lastmod: 'site' },
  { path: '/mentions-legales/', lastmod: 'site' },
];

export function sitemapEntries(c) {
  const day = ms => parisDateString(ms);
  const siteUpdated = toInstant(c.site.updatedAt);
  const pub = c.lists.published();
  const maxOf = list => Math.max(siteUpdated, ...list.map(e => lastModified(e, c.now)));
  const lastmod = {
    all: () => maxOf(pub),
    festival: () => maxOf(pub.filter(e => e.kind === 'festival')),
    session: () => maxOf(pub.filter(e => e.kind === 'session')),
    site: () => siteUpdated,
  };
  const fixed = STATIC_PAGES.map(p => ({ path: p.path, lastmod: day(lastmod[p.lastmod]()) }));
  const events = pub.filter(hasPage).map(e => ({ path: eventPath(e), lastmod: day(lastModified(e, c.now)) }));
  const hubsEnd = fixed.findIndex(p => p.path === '/sessions/') + 1;
  return [...fixed.slice(0, hubsEnd), ...events, ...fixed.slice(hubsEnd)];
}

export function sitemap(c) {
  const urls = sitemapEntries(c).map(p => `  <url>\n    <loc>${c.abs(p.path)}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function robots(c) {
  // Politique inchangée : tous les robots sont autorisés (aucune règle
  // spécifique GPTBot/entraînement n'a été décidée par l'association, V10).
  return `User-agent: *\nAllow: /\n\nSitemap: ${c.abs('/sitemap.xml')}\n`;
}

export function llms(c) {
  const upcoming = c.lists.upcoming();
  const announced = c.lists.announced();
  const archives = c.lists.past();
  const festivals = c.lists.festivals();
  const years = festivals.filter(e => c.state(e) === 'past' && e.status !== 'cancelled').map(e => c.year(e));
  const nextFestival = festivals.find(e => c.active(e));
  const announcedFestival = announced.find(e => e.kind === 'festival' && e.announcedYear);
  const festivalNote = [years.length ? `éditions ${listFr(years.map(String))}` : '', nextFestival ? `prochaine édition le ${c.dateText(nextFestival).toLowerCase()}` : announcedFestival ? `prochaine annoncée pour ${announcedFestival.announcedYear}` : ''].filter(Boolean).join(', ');
  const line = e => `- [${e.title}](${c.abs(eventPath(e))}) : ${c.dateText(e)}${formatHours(e) ? ', ' + formatHours(e) : ''}${e.venue ? ', ' + c.venueLine(e) : ''}${e.performers?.length ? `. Programmation : ${e.performers.map(p => p.name).join(', ')}` : ''}${e.priceText ? `. Tarif : ${e.priceText.replace(/\.$/, '')}` : ''}`;
  const o = c.site.organization;
  return `# Hoppy Music

> Hoppy Music est un projet musical associatif à Louvres (95380, Val-d'Oise, Île-de-France), porté par l'association Culture Louvres et Alentours. Il organise le Hoppy Music Festival (${festivalNote}) et les Hoppy Music Sessions, des soirées de concerts à thème entre deux festivals (roller disco, guinguette, soirée afro, jazz, nuit électronique). Tout se passe dans le Val-d'Oise (95), en Plaine de France, près de Roissy.

Ce fichier est généré automatiquement depuis les mêmes données que le site. Seules les dates confirmées par l'association sont listées ; un événement passé n'est jamais présenté comme à venir.

## Faits clés

- Organisateur : association ${o.name}, créée en ${o.foundingYear} à ${o.city} (${o.postalCode}, ${o.department})
- Éditions : ${festivals.length} Hoppy Music Festival, ${c.lists.sessions().length} Hoppy Music Sessions
- Comptes officiels : ${[...c.site.socials.map(s => s.url), o.helloasso, o.website].filter(Boolean).join(', ')}
- Wikidata : ${[c.site.brand?.wikidata, o.wikidata].filter(Boolean).join(', ')}
- Contact : ${c.abs('/qui-sommes-nous/#contact')}

## Prochains rendez-vous

${upcoming.length ? upcoming.map(line).join('\n') : `- Aucune date confirmée pour le moment : l'agenda ${c.season} est à venir.`}
${announced.map(e => `- ${e.title} : ${e.announcedYear ? `annoncé pour ${e.announcedYear}, ` : ''}date non annoncée.\n`).join('')}
## Pages principales

- [Accueil](${c.abs('/')})
- [Agenda](${c.abs('/agenda/')})
- [Hoppy Music Festival](${c.abs('/festival/')})
- [Hoppy Music Sessions](${c.abs('/sessions/')})
- [Infos pratiques et FAQ](${c.abs('/infos-pratiques/')})
- [Qui sommes-nous : l'association Culture Louvres et Alentours](${c.abs('/qui-sommes-nous/')})

## Archives

${archives.map(line).join('\n')}
`;
}
