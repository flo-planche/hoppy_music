#!/usr/bin/env node
// Générateur statique Hoppy Music — sans dépendance (Node ≥ 20).
//
// Source de vérité : data/events.json, data/site.json (et data/photos.json).
// Chaque page est un module de scripts/pages/ qui exporte render(ctx) → [{ file, path, html, event? }].
// Les styles assets/css/site.css = scripts/templates/base.css + pages.css + pages/<page>.css.
//
// Usage :
//   node scripts/generate.mjs                 # génère avec l'heure actuelle
//   node scripts/generate.mjs --now=2026-11-21T16:59:00+01:00   # horloge fixe (recette)
//   node scripts/generate.mjs --check         # échoue si les fichiers commités ne sont pas à jour
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateEvents, validatePhotos, publishedEvents, lastModified, toInstant, parisDateString } from './lib/events.mjs';
import { ROOT } from './lib/paths.mjs';
import { ctx } from './lib/context.mjs';
import { sitemap, robots, llms } from './lib/technical.mjs';
import * as home from './pages/home.mjs';
import * as agenda from './pages/agenda.mjs';
import * as festivalHub from './pages/festival-hub.mjs';
import * as sessionsHub from './pages/sessions-hub.mjs';
import * as session from './pages/session.mjs';
import * as festivalEdition from './pages/festival-edition.mjs';
import * as infosPratiques from './pages/infos-pratiques.mjs';
import * as quiSommesNous from './pages/qui-sommes-nous.mjs';
import * as notFound from './pages/not-found.mjs';

export { ROOT };
export { esc, jsonLd, imageSize } from './lib/html.mjs';
export { eventLd } from './lib/jsonld.mjs';
export { applyRegions } from './pages/home.mjs';

/** Registre des pages (ordre = ordre du sitemap pour les pages hors événements). */
export const PAGES = [home, agenda, festivalHub, sessionsHub, session, festivalEdition, infosPratiques, quiSommesNous, notFound];

export function loadData(root = ROOT) {
  const site = JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8'));
  const { events } = JSON.parse(readFileSync(join(root, 'data/events.json'), 'utf8'));
  const photosFile = join(root, 'data/photos.json');
  const photos = existsSync(photosFile) ? JSON.parse(readFileSync(photosFile, 'utf8')) : {};
  return { site, events, photos };
}

function siteCss() {
  const dir = join(ROOT, 'scripts/templates');
  const pageCss = readdirSync(join(dir, 'pages')).filter(f => f.endsWith('.css')).sort()
    .map(f => readFileSync(join(dir, 'pages', f), 'utf8'));
  return [
    '/* FICHIER GÉNÉRÉ par scripts/generate.mjs (scripts/templates/base.css + pages.css + pages/*.css) — ne pas modifier à la main. */',
    readFileSync(join(dir, 'base.css'), 'utf8').trim(),
    '',
    readFileSync(join(dir, 'pages.css'), 'utf8'),
    ...pageCss,
  ].join('\n');
}

/**
 * Construit le site en mémoire. Retourne une Map chemin relatif → contenu.
 * @param {{ now: number, site?: object, events?: object[], photos?: object }} options
 */
export function build({ now, site, events, photos } = {}) {
  if (typeof now !== 'number' || Number.isNaN(now)) throw new Error('build() exige une horloge `now` (timestamp ms)');
  const data = loadData();
  site = site || data.site;
  events = events || data.events;
  photos = photos || data.photos;
  const fileExists = src => existsSync(join(ROOT, src.replace(/^\//, '')));
  const errors = [...validateEvents(events), ...validatePhotos(photos, events, fileExists)];
  if (errors.length) throw new Error('Données invalides :\n - ' + errors.join('\n - '));

  const c = ctx(site, events, now);
  c.photoManifest = photos;
  const entries = PAGES.flatMap(m => m.render(c));

  const day = ms => parisDateString(ms);
  const siteUpdated = toInstant(site.updatedAt);
  const pub = publishedEvents(events);
  const maxOf = list => Math.max(siteUpdated, ...list.map(e => lastModified(e, now)));
  const lastmodFor = entry => {
    if (entry.event) return day(lastModified(entry.event, now));
    if (entry.path === '/festival/') return day(maxOf(pub.filter(e => e.kind === 'festival')));
    if (entry.path === '/sessions/') return day(maxOf(pub.filter(e => e.kind === 'session')));
    if (entry.lastmod === 'site') return day(siteUpdated);
    return day(maxOf(pub));
  };

  // Pages fixes dans l'ordre du registre, pages d'événements dans l'ordre chronologique
  // (insérées après les hubs).
  const order = pub.map(e => e.id);
  const fixed = entries.filter(e => !e.event);
  const evPages = entries.filter(e => e.event).sort((a, b) => order.indexOf(a.event.id) - order.indexOf(b.event.id));
  const hubsEnd = fixed.findIndex(e => e.path === '/sessions/') + 1;
  const ordered = [...fixed.slice(0, hubsEnd), ...evPages, ...fixed.slice(hubsEnd)];

  const files = new Map();
  for (const e of ordered) files.set(e.file, e.html);
  files.set('assets/css/site.css', siteCss());

  const sitemapPages = ordered.filter(e => e.path).map(e => ({ path: e.path, lastmod: lastmodFor(e) }));
  files.set('sitemap.xml', sitemap(c, sitemapPages));
  files.set('robots.txt', robots(c));
  files.set('llms.txt', llms(c));
  return files;
}

function parseNow(argv) {
  const arg = argv.find(a => a.startsWith('--now='));
  const raw = arg ? arg.slice(6) : process.env.HOPPY_NOW;
  if (!raw) return Date.now();
  const t = Date.parse(raw);
  if (Number.isNaN(t)) throw new Error(`--now invalide : ${raw}`);
  return t;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  const files = build({ now: parseNow(argv) });
  const stale = [];
  for (const [rel, content] of files) {
    const target = join(ROOT, rel);
    const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (current === content) continue;
    if (check) { stale.push(rel); continue; }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    console.log(`écrit  ${rel}`);
  }
  if (check) {
    if (stale.length) {
      console.error(`Fichiers générés obsolètes (lancer node scripts/generate.mjs) :\n - ${stale.join('\n - ')}`);
      process.exit(1);
    }
    console.log('Fichiers générés à jour.');
  }
}
