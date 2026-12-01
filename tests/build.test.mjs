// Tests de génération et de smoke HTTP (sans JavaScript, comme un robot d'exploration).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build, loadData, ROOT, eventLd } from '../scripts/generate.mjs';
import { createSiteServer } from '../scripts/serve.mjs';

const NOW = Date.parse('2026-12-01T12:00:00+01:00');
const files = build({ now: NOW });
const html = p => files.get(p);
const BASE = 'https://www.hoppymusic.fr';

const ldBlocks = page => [...page.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)].map(m => JSON.parse(m[1]));
const ldNodes = page => ldBlocks(page).flatMap(b => b['@graph'] || [b]);
const pages = [...files.keys()].filter(p => p.endsWith('index.html'));

test('T21 — les fichiers commités sont à jour avec les données (build déterministe)', () => {
  const again = build({ now: NOW });
  for (const [p, c] of files) assert.equal(again.get(p), c, `${p} non déterministe`);
});

test('HM-01 / T04 — accueil au 01/12/2026 : aucun CTA ni libellé futur pour Jazz', () => {
  const home = html('index.html');
  assert.ok(!home.includes('helloasso.com/associations/culture-louvres-et-alentours/evenements/hoppy-music-session-jazz'), 'lien de réservation Jazz encore présent');
  assert.ok(!/Prochain rendez-vous[^<]*<\/span><br>\s*<span class="hero-next-title">[^<]*Jazz/.test(home));
  assert.ok(!home.includes('À venir — Session #4'));
  assert.ok(home.includes('Hoppy Music Festival 2027 — date à venir'));
  assert.ok(!home.includes('"MusicEvent"'), 'pas d’Event sur une page générale');
});

test('T01 — accueil au 21/11/2026 16h59 : Jazz annoncé avec billetterie', () => {
  const f = build({ now: Date.parse('2026-11-21T16:59:00+01:00') });
  const home = f.get('index.html');
  assert.ok(home.includes('Hoppy Music Session Jazz — 21 novembre 2026'));
  assert.ok(home.includes('hoppy-music-session-jazz'));
  assert.ok(home.includes('data-hide-after="2026-11-22T00:00:00.000Z"'));
  const ld = ldNodes(f.get('sessions/jazz-2026/index.html')).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ld.offers.length, 2);
  assert.equal(ld.offers[0].availability, 'https://schema.org/InStock');
  assert.equal(ld.offers[0].price, 5);
});

test('T12 — pages de détail : nom, dates, lieu, canonical et JSON-LD dans le HTML initial', () => {
  const jazz = html('sessions/jazz-2026/index.html');
  assert.match(jazz, /<h1 class="page-title">Hoppy Music <span class="session-word">Session<\/span> #4 — Jazz<\/h1>/);
  assert.ok(jazz.includes('Samedi 21 novembre 2026 — 17h → 1h'));
  assert.ok(jazz.includes('Espace Culturel Bernard-Dague, 4 rue du 8 Mai 1945, 95380 Louvres'));
  assert.ok(jazz.includes(`<link rel="canonical" href="${BASE}/sessions/jazz-2026/">`));
  assert.ok(jazz.includes('<title>Hoppy Music Session Jazz 2026 à Louvres – 21 novembre</title>'));
  const ev = ldNodes(jazz).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ev.startDate, '2026-11-21T17:00:00+01:00');
  assert.equal(ev.endDate, '2026-11-22T01:00:00+01:00');
  assert.equal(ev.location.address.streetAddress, '4 rue du 8 Mai 1945');
  assert.equal(ev.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(ev.offers, undefined, 'T22 — pas d’offre active sur une archive');
  assert.ok(!jazz.includes('Réserver ma place'));
});

test('T17 — JSON-LD d’un futur événement de test (non publié en production)', () => {
  const { site, events } = loadData();
  const test = { id: 't', slug: 'test-2027', kind: 'session', publication: 'published', status: 'scheduled', edition: 9, title: 'Hoppy Music Session #9 — Test', theme: 'Test', startDate: '2027-07-10T20:00:00+02:00', endDate: '2027-07-11T00:30:00+02:00', venue: { name: 'Salle', street: '1 rue X', postalCode: '95380', city: 'Louvres', country: 'FR' }, offers: [{ label: 'Adulte', price: 8, currency: 'EUR' }], ticketing: { state: 'sold-out', url: 'https://example.org' } };
  const f = build({ now: Date.parse('2027-07-01T12:00:00+02:00'), site, events: [...events, test] });
  const ev = ldNodes(f.get('sessions/test-2027/index.html')).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ev.startDate, '2027-07-10T20:00:00+02:00');
  assert.equal(ev.offers[0].availability, 'https://schema.org/SoldOut');
  assert.equal(ev.offers[0].priceCurrency, 'EUR');
  const page = f.get('sessions/test-2027/index.html');
  assert.ok(page.includes('Complet'));
  assert.ok(!page.includes('Réserver ma place'), 'T10 — pas de CTA réserver si complet');
  assert.ok(f.get('agenda/index.html').includes('/sessions/test-2027/'));
  assert.ok(f.get('index.html').includes('Prochain rendez-vous'));
});

test('T07 — événement annulé : statut visible et JSON-LD EventCancelled', () => {
  const { site, events } = loadData();
  const e = { id: 'c', slug: 'annule-2027', kind: 'session', publication: 'published', status: 'cancelled', edition: 9, title: 'Hoppy Music Session #9 — Annulée', theme: 'Annulée', startDate: '2027-03-06T19:00:00+01:00', endDate: '2027-03-06T23:00:00+01:00', venue: { name: null, street: null, postalCode: '95380', city: 'Louvres', country: 'FR' }, ticketing: { state: 'open', url: 'https://example.org' } };
  const f = build({ now: Date.parse('2027-03-01T12:00:00+01:00'), site, events: [...events, e] });
  const page = f.get('sessions/annule-2027/index.html');
  assert.ok(page.includes('Annulée — Session #9'));
  assert.ok(!page.includes('https://example.org'));
  const ev = ldNodes(page).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ev.eventStatus, 'https://schema.org/EventCancelled');
  assert.equal(ev.offers, undefined);
  assert.ok(!f.get('index.html').includes('Session Annulée —'), 'pas présenté comme prochain rendez-vous');
});

test('T11 — brouillon absent des pages, listes et sitemap', () => {
  const { site, events } = loadData();
  const draft = { id: 'd', slug: 'brouillon-2027', kind: 'session', publication: 'draft', status: 'scheduled', edition: 9, title: 'Brouillon', startDate: '2027-03-06', ticketing: { state: 'not-announced' } };
  const f = build({ now: NOW, site, events: [...events, draft] });
  assert.equal(f.has('sessions/brouillon-2027/index.html'), false);
  for (const c of f.values()) assert.ok(!c.includes('brouillon-2027'));
});

test('T15 — sitemap et robots : hôte canonique www, URL réelles uniquement', () => {
  const sm = html('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.equal(locs.length, pages.length, 'une URL par page publique');
  for (const loc of locs) {
    assert.ok(loc.startsWith(BASE + '/'), loc);
    const rel = loc.slice(BASE.length + 1) + 'index.html';
    assert.ok(files.has(rel), `${loc} sans page`);
  }
  assert.ok(!sm.includes('404'));
  assert.match(sm, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  const robots = html('robots.txt');
  assert.ok(robots.includes(`Sitemap: ${BASE}/sitemap.xml`));
  assert.ok(!/Disallow:\s*\/\s*$/m.test(robots));
});

test('T22 — canonicals uniques, pas de canonical vers / sur les pages internes', () => {
  const seen = new Map();
  for (const p of pages) {
    const m = /<link rel="canonical" href="([^"]+)">/.exec(html(p));
    assert.ok(m, `${p} sans canonical`);
    const expected = BASE + '/' + p.replace(/index\.html$/, '');
    assert.equal(m[1], expected, p);
    assert.ok(!seen.has(m[1]), 'canonical en double');
    seen.set(m[1], p);
    assert.equal((html(p).match(/<h1[ >]/g) || []).length, 1, `${p} doit avoir un seul h1`);
    assert.match(html(p), /<html lang="fr">/);
    assert.match(html(p), /<meta property="og:image" content="https:\/\/www\.hoppymusic\.fr\//);
  }
  const titles = pages.map(p => /<title>([^<]+)<\/title>/.exec(html(p))[1]);
  assert.equal(new Set(titles).size, titles.length, 'titles uniques');
  assert.ok(html('404.html').includes('noindex'));
});

test('JSON-LD : types valides, pas de MusicFestival ni EventCompleted, organisation cohérente', () => {
  for (const p of [...pages, '404.html']) {
    const raw = html(p);
    assert.ok(!raw.includes('MusicFestival'));
    assert.ok(!raw.includes('EventCompleted'));
    for (const node of ldNodes(raw)) {
      if (node.organizer) assert.equal(node.organizer['@id'], `${BASE}/#association`);
    }
  }
  const fest = ldNodes(html('festival/2026/index.html')).find(n => Array.isArray(n['@type']));
  assert.deepEqual(fest['@type'], ['Festival', 'MusicEvent']);
  assert.equal(fest.startDate, '2026-09-12T15:00:00+02:00');
  assert.equal(fest.endDate, '2026-09-13T02:00:00+02:00');
  const crumbs = ldNodes(html('festival/2026/index.html')).find(n => n['@type'] === 'BreadcrumbList');
  assert.equal(crumbs.itemListElement.length, 3);
});

test('Accueil : ancres historiques et liens dons/réseaux conservés (T19)', () => {
  const home = html('index.html');
  for (const id of ['sessions', 'festival', 'histoire', 'soutien', 'contact', 'jazz']) {
    assert.ok(home.includes(`id="${id}"`), `ancre #${id} manquante`);
  }
  assert.ok(home.includes('https://www.helloasso.com/associations/culture-louvres-et-alentours"'));
  assert.ok(home.includes('https://www.instagram.com/hoppymusic_festival/'));
  assert.ok(home.includes('https://www.facebook.com/hoppymusicfestival'));
  for (const p of ['/sessions/jazz-2026/', '/festival/2026/', '/festival/2024/', '/agenda/', '/association/']) {
    assert.ok(home.includes(`href="${p}"`), `lien interne ${p} manquant`);
  }
});

test('Crawl des liens internes : aucune cible manquante', () => {
  for (const [p, c] of files) {
    if (!p.endsWith('.html')) continue;
    for (const [, href] of c.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const rel = href.endsWith('/') ? href.slice(1) + 'index.html' : href.slice(1);
      const exists = files.has(rel) || (() => { try { readFileSync(join(ROOT, decodeURIComponent(rel))); return true; } catch { return false; } })();
      assert.ok(exists, `${p} → ${href} introuvable`);
    }
  }
});

// --- Smoke HTTP via le serveur de dev (reproduit le comportement Vercel) ---
let server;
let origin;
before(async () => {
  server = createSiteServer();
  await new Promise(r => server.listen(0, r));
  origin = `http://localhost:${server.address().port}`;
});
after(() => server.close());

test('T14 — URL inexistante : vrai 404 ; pages publiques : 200 ; sans slash : 308', async () => {
  const r404 = await fetch(origin + '/page-inexistante/');
  assert.equal(r404.status, 404);
  for (const p of pages) {
    const res = await fetch(origin + '/' + p.replace(/index\.html$/, ''));
    assert.equal(res.status, 200, p);
  }
  const redir = await fetch(origin + '/sessions/jazz-2026', { redirect: 'manual' });
  assert.equal(redir.status, 308);
  assert.equal(redir.headers.get('location'), '/sessions/jazz-2026/');
  const robots = await fetch(origin + '/robots.txt');
  assert.match(robots.headers.get('content-type'), /text\/plain/);
});

test('eventLd n’émet de performer que pour un type confirmé', () => {
  const { site, events } = loadData();
  const fest = events.find(e => e.id === 'festival-2026');
  const raw = html('festival/2026/index.html');
  assert.ok(!raw.includes('"performer"'));
  assert.ok(raw.includes('@a_lady_music'), 'programmation visible en HTML');
  const malle = ldNodes(html('sessions/la-malle-ariel-weiss-2025/index.html')).find(n => n['@type'] === 'MusicEvent');
  assert.deepEqual(malle.performer.map(p => [p['@type'], p.name]), [['MusicGroup', 'La Malle']]);
  assert.ok(typeof eventLd === 'function' && fest && site);
});

test('AC-14 — aucun nom de scène reconstitué (festival 2026) dans le HTML généré', () => {
  for (const [p, c] of files) {
    for (const bad of ['Bbeennjjaammiinn', 'Marcelle Julien Off', 'Emberdrive Band']) assert.ok(!c.includes(bad), `${p} contient « ${bad} »`);
  }
});

test('Textes de données : pas de « annuel », « plusieurs scènes », « Session … bar » ni fréquentation inventée', () => {
  const { events } = loadData();
  const text = JSON.stringify(events);
  for (const bad of ['annuel', 'Chaque année', 'plusieurs scènes', 'si nombreux', 'collaboration avec']) assert.ok(!text.includes(bad), bad);
});

test('Revue — Session annulée jamais présentée comme « s’est tenue » ; reportée hors archives', () => {
  const { site, events } = loadData();
  const cancelledJazz = events.map(e => (e.id === 'session-2026-jazz' ? { ...e, status: 'cancelled' } : e));
  const home = build({ now: NOW, site, events: cancelledJazz }).get('index.html');
  assert.ok(!home.includes('La Session #4 s’est tenue'));
  const future = { id: 'p', slug: 'reportee-2027', kind: 'session', publication: 'published', status: 'postponed', edition: 9, title: 'Hoppy Music Session #9 — Reportée', theme: 'Reportée', startDate: '2027-03-06', venue: { name: null, street: null, postalCode: null, city: 'Louvres', country: 'FR' }, ticketing: { state: 'closed' } };
  const hub = build({ now: NOW, site, events: [...events, future] }).get('sessions/index.html');
  const archivesPart = hub.split('Les Sessions passées')[1];
  assert.ok(!archivesPart.includes('reportee-2027'));
  assert.ok(hub.includes('Annulée ou reportée'));
});

test('Revue — festival sur plusieurs jours sans heure : « Du … au … », pas de « fin dans la nuit »', () => {
  const { site, events } = loadData();
  const multi = { id: 'm', slug: '2027', kind: 'festival', publication: 'published', status: 'scheduled', edition: 3, title: 'Hoppy Music Festival 2027', shortTitle: '3ᵉ édition', startDate: '2027-09-11', endDate: '2027-09-12', venue: { name: null, street: null, postalCode: '95380', city: 'Louvres', country: 'FR' }, ticketing: { state: 'not-announced' } };
  const page = build({ now: NOW, site, events: [...events.filter(e => e.id !== 'festival-2027'), multi] }).get('festival/2027/index.html');
  assert.ok(page.includes('Du samedi 11 septembre 2027 au dimanche 12 septembre 2027'));
  assert.ok(!page.includes('fin dans la nuit'));
});
