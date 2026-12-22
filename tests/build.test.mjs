// Tests du site construit par Astro (HTML statique lu comme un robot, sans JavaScript).
// Plusieurs builds réels, horloge figée par HOPPY_NOW, dans des dossiers temporaires :
// « Données réelles » = data/ sans les événements ajoutés après le 01/12/2026 (tests/snapshot.mjs).
//   A — données réelles au 01/12/2026 12:00 (cas principal) ;
//   B — données réelles au 21/11/2026 16:59 (billetterie Jazz ouverte) ;
//   C — données réelles + événements de test au 01/03/2027 12:00 (complet, annulé, reporté,
//       brouillon, festival sur deux jours, Jazz annulée) ;
//   D — données invalides : le build doit échouer ;
//   E, F, G — données réelles au 21/11/2026 17:00, au 22/11/2026 00:30 et 01:00 (T02, T03, T04).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, existsSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { createSiteServer } from '../scripts/serve.mjs';
import { loadData } from '../src/lib/data.mjs';
import { snapshotData, writeSnapshot } from './snapshot.mjs';

const ROOT = process.cwd();
const ASTRO = join(ROOT, 'node_modules', 'astro', 'bin', 'astro.mjs');
const BASE = 'https://www.hoppymusic.fr';
const TMP = mkdtempSync(join(tmpdir(), 'hoppy-build-'));

function runAstroBuild(name, { now, dataDir }) {
  const outDir = join(TMP, name);
  // Caches propres à chaque build (HOPPY_CACHE_DIR, voir astro.config.mjs).
  const env = { ...process.env, HOPPY_NOW: now, HOPPY_OUT_DIR: outDir, HOPPY_CACHE_DIR: join(TMP, `${name}-cache`), ASTRO_TELEMETRY_DISABLED: '1' };
  if (dataDir) env.HOPPY_DATA_DIR = dataDir; else delete env.HOPPY_DATA_DIR;
  return new Promise(resolve => {
    const child = spawn(process.execPath, [ASTRO, 'build'], { cwd: ROOT, env });
    let log = '';
    child.stdout.on('data', d => { log += d; });
    child.stderr.on('data', d => { log += d; });
    child.on('close', code => resolve({ code, log, outDir }));
  });
}

// Un build peut échouer sur un fichier momentanément verrouillé (.astro/ partagé avec un
// serveur de dev ou un autre build, antivirus Windows) : une seule nouvelle tentative, et
// seulement pour ce type d'erreur système.
async function astroBuild(name, opts) {
  const first = await runAstroBuild(name, opts);
  if (first.code === 0 || !/\b(EBUSY|EPERM|ENOTEMPTY|EACCES|ENOENT)\b/.test(first.log)) return first;
  rmSync(join(TMP, name), { recursive: true, force: true });
  return runAstroBuild(name, opts);
}

/** Lecture d'un site construit : Map chemin relatif (« sessions/jazz-2026/index.html ») → contenu. */
function readSite(dir) {
  const files = new Map();
  const walk = d => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) { if (name !== 'assets' && name !== '_astro') walk(p); continue; }
      if (/\.(html|xml|txt)$/.test(name)) files.set(relative(dir, p).split(sep).join('/'), readFileSync(p, 'utf8'));
    }
  };
  walk(dir);
  return files;
}

function fixtureData() {
  const { site, events, photos } = snapshotData();
  const dir = join(TMP, 'data-fixture');
  const extra = [
    { id: 't', slug: 'test-2027', kind: 'session', publication: 'published', status: 'scheduled', edition: 9, title: 'Hoppy Music Session #9 : Test', theme: 'Test', startDate: '2027-07-10T20:00:00+02:00', endDate: '2027-07-11T00:30:00+02:00', venue: { name: 'Salle', street: '1 rue X', postalCode: '95380', city: 'Louvres', country: 'FR' }, offers: [{ label: 'Adulte', price: 8, currency: 'EUR' }], ticketing: { state: 'sold-out', url: 'https://example.org/complet' }, updatedAt: '2027-02-01' },
    { id: 'c', slug: 'annule-2027', kind: 'session', publication: 'published', status: 'cancelled', edition: 10, title: 'Hoppy Music Session #10 : Annulée', theme: 'Annulée', startDate: '2027-03-06T19:00:00+01:00', endDate: '2027-03-06T23:00:00+01:00', venue: { name: null, street: null, postalCode: '95380', city: 'Louvres', country: 'FR' }, ticketing: { state: 'open', url: 'https://example.org/annule' }, updatedAt: '2027-02-01' },
    { id: 'd', slug: 'brouillon-2027', kind: 'session', publication: 'draft', status: 'scheduled', edition: 11, title: 'Brouillon', startDate: '2027-03-06', ticketing: { state: 'not-announced' }, updatedAt: '2027-02-01' },
    { id: 'p', slug: 'reportee-2027', kind: 'session', publication: 'published', status: 'postponed', edition: 12, title: 'Hoppy Music Session #12 : Reportée', theme: 'Reportée', startDate: '2027-03-06', venue: { name: null, street: null, postalCode: null, city: 'Louvres', country: 'FR' }, ticketing: { state: 'closed' }, updatedAt: '2027-02-01' },
    { id: 'm', slug: '2027', kind: 'festival', publication: 'published', status: 'scheduled', edition: 3, title: 'Hoppy Music Festival 2027', shortTitle: '3ᵉ édition', startDate: '2027-09-11', endDate: '2027-09-12', venue: { name: null, street: null, postalCode: '95380', city: 'Louvres', country: 'FR' }, ticketing: { state: 'not-announced' }, updatedAt: '2027-02-01' },
  ];
  const all = [...events.filter(e => e.id !== 'festival-2027').map(e => (e.id === 'session-2026-jazz' ? { ...e, status: 'cancelled' } : e)), ...extra];
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'events.json'), JSON.stringify({ events: all }));
  writeFileSync(join(dir, 'site.json'), JSON.stringify(site));
  writeFileSync(join(dir, 'photos.json'), JSON.stringify(photos));
  return dir;
}
function invalidData() {
  return writeSnapshot(join(TMP, 'data-invalid'), d => ({ ...d, events: [...d.events, { ...d.events[0], slug: 'Slug Invalide' }] }));
}
let SNAP;
const snap = () => (SNAP ||= writeSnapshot(join(TMP, 'data-snapshot')));

let A; let B; let C; let D; let E; let F; let G;
let server; let origin;
before(async () => {
  const a = await astroBuild('a', { now: '2026-12-01T12:00:00+01:00', dataDir: snap() });
  assert.equal(a.code, 0, a.log);
  A = { ...a, files: readSite(a.outDir) };
  const b = await astroBuild('b', { now: '2026-11-21T16:59:00+01:00', dataDir: snap() });
  assert.equal(b.code, 0, b.log);
  B = { ...b, files: readSite(b.outDir) };
  const c = await astroBuild('c', { now: '2027-03-01T12:00:00+01:00', dataDir: fixtureData() });
  assert.equal(c.code, 0, c.log);
  C = { ...c, files: readSite(c.outDir) };
  D = await astroBuild('d', { now: '2026-12-01T12:00:00+01:00', dataDir: invalidData() });
  for (const [name, now] of [['e', '2026-11-21T17:00:00+01:00'], ['f', '2026-11-22T00:30:00+01:00'], ['g', '2026-11-22T01:00:00+01:00']]) {
    const r = await astroBuild(name, { now, dataDir: snap() });
    assert.equal(r.code, 0, r.log);
    const built = { ...r, files: readSite(r.outDir) };
    if (name === 'e') E = built; else if (name === 'f') F = built; else G = built;
  }
  server = createSiteServer(A.outDir);
  await new Promise(r => server.listen(0, r));
  origin = `http://localhost:${server.address().port}`;
});
after(() => {
  server?.close();
  rmSync(TMP, { recursive: true, force: true });
});

const ldNodes = page => [...page.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)]
  .map(m => JSON.parse(m[1])).flatMap(b => b['@graph'] || [b]);
const pagesOf = files => [...files.keys()].filter(p => p.endsWith('index.html'));
const canonical = page => /<link rel="canonical" href="([^"]+)">/.exec(page)?.[1];
const text = page => page.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('Build : succès sans erreur, pages attendues', () => {
  for (const p of ['index.html', '404.html', 'agenda/index.html', 'festival/index.html', 'festival/2024/index.html', 'festival/2026/index.html',
    'sessions/index.html', 'sessions/jazz-2026/index.html', 'sessions/roller-2026/index.html', 'sessions/nuit-electronique-2025/index.html',
    'sessions/la-malle-ariel-weiss-2025/index.html', 'infos-pratiques/index.html', 'qui-sommes-nous/index.html', 'sitemap.xml', 'robots.txt', 'llms.txt']) {
    assert.ok(A.files.has(p), `${p} manquant`);
  }
  assert.ok(!A.files.has('association/index.html'), '/association/ est une redirection Vercel, plus une page');
  assert.ok(!/\[ERROR\]|error/i.test(A.log.replace(/0 errors?/gi, '')), A.log);
});

test('Build : données invalides → échec du build avec message explicite', () => {
  assert.notEqual(D.code, 0, 'le build aurait dû échouer');
  assert.match(D.log, /Données invalides/);
  assert.match(D.log, /slug invalide/);
});

test('HM-01 / T04 — accueil au 01/12/2026 : aucun CTA ni libellé futur pour Jazz', () => {
  const home = A.files.get('index.html');
  assert.ok(!home.includes('helloasso.com/associations/culture-louvres-et-alentours/evenements/hoppy-music-session-jazz'), 'lien de réservation Jazz encore présent');
  assert.ok(!/Prochain rendez-vous[^<]*<\/span><br>\s*<span class="hero-next-title">[^<]*Jazz/.test(home));
  assert.ok(!home.includes('À venir · Session #4'));
  assert.ok(text(home).includes('Agenda 2027 à venir'), 'agenda de la saison suivante annoncé sans date inventée');
  assert.ok(!text(home).includes('Festival 2027'), 'pas de festival 2027 annoncé');
  assert.ok(!home.includes('"MusicEvent"'), 'pas d’Event sur une page générale');
});

test('T01 — build au 21/11/2026 16:59 : billetterie Jazz visible, garde-fou data-hide-after, offres InStock', () => {
  const home = B.files.get('index.html');
  assert.ok(text(home).includes('Hoppy Music Session Jazz, 21 novembre 2026'));
  assert.ok(home.includes('hoppy-music-session-jazz'));
  assert.ok(home.includes('data-hide-after="2026-11-22T00:00:00.000Z"'));
  const jazz = B.files.get('sessions/jazz-2026/index.html');
  assert.ok(jazz.includes('Réserver ma place'));
  assert.match(jazz, /<a href="[^"]*hoppy-music-session-jazz[^"]*"[^>]*data-hide-after="2026-11-22T00:00:00.000Z"/);
  const ld = ldNodes(jazz).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ld.offers.length, 2);
  assert.equal(ld.offers[0].availability, 'https://schema.org/InStock');
  assert.equal(ld.offers[0].price, 5);
  assert.ok(B.files.get('llms.txt').includes('## Prochains rendez-vous\n\n- [Hoppy Music Session #4 : Jazz]'));
});

test('T12 — pages de détail : nom, dates, lieu, canonical et JSON-LD dans le HTML initial', () => {
  const jazz = A.files.get('sessions/jazz-2026/index.html');
  assert.match(jazz, /<h1 class="page-title"[^>]*>Hoppy Music <span class="session-word"[^>]*>Session<\/span>&nbsp;#4&nbsp;: Jazz<\/h1>/, 'insécables : pas de ligne qui commence par « — » ou « #4 »');
  assert.ok(text(jazz).includes('le samedi 21 novembre 2026, de 17h à 1h du matin'), 'date et horaires dans la phrase d’intro (la fiche ne la répète plus pour une archive)');
  assert.ok(text(jazz).includes('Espace Culturel Bernard-Dague, 4 rue du 8 Mai 1945, 95380 Louvres'));
  assert.equal(canonical(jazz), `${BASE}/sessions/jazz-2026/`);
  assert.ok(jazz.includes('<title>Soirée jazz à Louvres (95), 21 novembre 2026 | Hoppy Music</title>'));
  const ev = ldNodes(jazz).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ev.startDate, '2026-11-21T17:00:00+01:00');
  assert.equal(ev.endDate, '2026-11-22T01:00:00+01:00');
  assert.equal(ev.location.address.streetAddress, '4 rue du 8 Mai 1945');
  assert.equal(ev.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(ev.offers, undefined, 'T22 — pas d’offre active sur une archive');
  assert.ok(ev.image[0].endsWith('/photo-01.jpg'), 'photos avant l’affiche');
  assert.ok(!jazz.includes('Réserver ma place'));
  // Hero = photo réelle heroCandidate, jamais l'affiche, srcset 800/1600, prioritaire
  assert.match(jazz, /<img src="\/assets\/images\/events\/session-2026-jazz\/photo-01\.jpg" srcset="[^"]*photo-01-800\.jpg 800w, [^"]*photo-01\.jpg 1600w"[^>]*fetchpriority="high"/);
  const malle = A.files.get('sessions/la-malle-ariel-weiss-2025/index.html');
  assert.equal(ldNodes(malle).find(n => n['@type'] === 'MusicEvent').doorTime, '2025-04-18T20:00:00+02:00');
});

test('T17 — futur événement complet : JSON-LD SoldOut, « Complet », pas de bouton réserver', () => {
  const page = C.files.get('sessions/test-2027/index.html');
  const ev = ldNodes(page).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ev.startDate, '2027-07-10T20:00:00+02:00');
  assert.equal(ev.offers[0].availability, 'https://schema.org/SoldOut');
  assert.equal(ev.offers[0].priceCurrency, 'EUR');
  assert.ok(page.includes('Complet'));
  assert.ok(!page.includes('Réserver ma place'), 'T10 — pas de CTA réserver si complet');
  assert.ok(C.files.get('agenda/index.html').includes('/sessions/test-2027/'));
  assert.ok(C.files.get('index.html').includes('Prochain rendez-vous'));
});

test('T07 — événement annulé : statut visible, pas de lien de vente, JSON-LD EventCancelled', () => {
  const page = C.files.get('sessions/annule-2027/index.html');
  assert.ok(text(page).includes('Annulée · Session #10'));
  assert.ok(!page.includes('https://example.org/annule'));
  const ev = ldNodes(page).find(n => n['@type'] === 'MusicEvent');
  assert.equal(ev.eventStatus, 'https://schema.org/EventCancelled');
  assert.equal(ev.offers, undefined);
  assert.ok(!text(C.files.get('index.html')).includes('Session Annulée,'), 'pas présenté comme prochain rendez-vous');
});

test('T11 — brouillon absent des pages, listes et sitemap', () => {
  assert.equal(C.files.has('sessions/brouillon-2027/index.html'), false);
  for (const content of C.files.values()) assert.ok(!content.includes('brouillon-2027'));
});

test('Revue — Session annulée jamais « s’est tenue » ; reportée hors archives', () => {
  const jazz = C.files.get('sessions/jazz-2026/index.html');
  assert.ok(!/s(’|'|&#39;)est tenue/.test(jazz), 'Jazz annulée présentée comme tenue');
  assert.ok(!text(C.files.get('index.html')).includes('La Session #4 s’est tenue'));
  const hub = C.files.get('sessions/index.html');
  const archivesPart = hub.split('Les Sessions passées')[1];
  assert.ok(!archivesPart.includes('reportee-2027'));
  assert.ok(hub.includes('Annulée ou reportée'));
});

test('Revue — festival sur plusieurs jours sans heure : « Du … au … », pas de « fin dans la nuit »', () => {
  const page = C.files.get('festival/2027/index.html');
  assert.ok(text(page).includes('Du samedi 11 septembre 2027 au dimanche 12 septembre 2027'));
  assert.ok(!page.includes('fin dans la nuit'));
});

test('T15 — sitemap et robots : hôte canonique www, URL réelles uniquement, lastmod réels', () => {
  const sm = A.files.get('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const pages = pagesOf(A.files);
  assert.equal(locs.length, pages.length, 'une URL par page publique (registre STATIC_PAGES à jour)');
  for (const loc of locs) {
    assert.ok(loc.startsWith(BASE + '/'), loc);
    assert.ok(A.files.has(loc.slice(BASE.length + 1) + 'index.html'), `${loc} sans page`);
  }
  assert.ok(!sm.includes('404'));
  const lastmods = [...sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m => m[1]);
  assert.equal(lastmods.length, locs.length);
  for (const d of lastmods) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(d) && d <= '2026-12-01', `lastmod ${d}`);
  const robots = A.files.get('robots.txt');
  assert.equal(robots, `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
});

test('T22 — canonicals uniques, un seul h1, og:image absolue, titles uniques, 404 noindex', () => {
  const seen = new Set();
  const titles = [];
  for (const p of pagesOf(A.files)) {
    const page = A.files.get(p);
    const can = canonical(page);
    assert.equal(can, BASE + '/' + p.replace(/index\.html$/, ''), p);
    assert.ok(!seen.has(can), 'canonical en double');
    seen.add(can);
    assert.equal((page.match(/<h1[ >]/g) || []).length, 1, `${p} doit avoir un seul h1`);
    assert.match(page, /<html lang="fr"/);
    assert.match(page, /<meta property="og:image" content="https:\/\/www\.hoppymusic\.fr\//);
    assert.match(page, /<meta name="description" content="[^"]{50,}"/, `${p} : meta description`);
    titles.push(/<title>([^<]+)<\/title>/.exec(page)[1]);
  }
  assert.equal(new Set(titles).size, titles.length, 'titles uniques');
  const notFound = A.files.get('404.html');
  assert.ok(notFound.includes('noindex'));
  assert.equal(canonical(notFound), undefined);
});

test('JSON-LD : types valides, organisation et marque, fil d’Ariane', () => {
  for (const p of [...pagesOf(A.files), '404.html']) {
    const raw = A.files.get(p);
    assert.ok(!raw.includes('MusicFestival'));
    assert.ok(!raw.includes('EventCompleted'));
    for (const node of ldNodes(raw)) if (node.organizer) assert.equal(node.organizer['@id'], `${BASE}/#association`);
  }
  const home = ldNodes(A.files.get('index.html'));
  assert.deepEqual(home.map(n => n['@type']), ['Organization', 'Brand', 'WebSite']);
  assert.equal(home[0].url, `${BASE}/qui-sommes-nous/`);
  assert.equal(home[0].brand['@id'], `${BASE}/#brand`);
  assert.ok(home[1].sameAs.includes('https://www.instagram.com/hoppymusic_festival/'));
  assert.ok(home[1].sameAs.includes('https://www.wikidata.org/wiki/Q142380414'));
  assert.ok(home[0].sameAs.includes('https://www.wikidata.org/wiki/Q142380423'));
  const fest = ldNodes(A.files.get('festival/2026/index.html')).find(n => Array.isArray(n['@type']));
  assert.deepEqual(fest['@type'], ['Festival', 'MusicEvent']);
  assert.equal(fest.startDate, '2026-09-12T15:00:00+02:00');
  assert.equal(fest.endDate, '2026-09-13T02:00:00+02:00');
  const crumbs = ldNodes(A.files.get('festival/2026/index.html')).find(n => n['@type'] === 'BreadcrumbList');
  assert.equal(crumbs.itemListElement.length, 3);
  assert.ok(ldNodes(A.files.get('qui-sommes-nous/index.html')).some(n => n['@type'] === 'Organization'));
});

test('eventLd n’émet de performer que pour un type confirmé', () => {
  const raw = A.files.get('festival/2026/index.html');
  const fest = ldNodes(raw).find(n => n.startDate === '2026-09-12T15:00:00+02:00');
  // Types confirmés par l'association (02/12 et 04/12/2026) ; un duo est un MusicGroup.
  assert.deepEqual(fest.performer.map(p => [p['@type'], p.name]), [
    ['Person', 'A Lady'], ['MusicGroup', 'Marcelle Julien'], ['Person', 'AJIL'], ['Person', 'KOMLILY'],
    ['MusicGroup', 'Ember Drive'], ['Person', 'Benjamin Landry'], ['Person', 'Randomprogression'],
  ]);
  assert.ok(raw.includes('A Lady'), 'programmation visible en HTML (nom de scène)');
  assert.match(raw, /<a href="https:\/\/www\.instagram\.com\/a_lady_music\/" target="_blank" rel="noopener"/);
  const malle = ldNodes(A.files.get('sessions/la-malle-ariel-weiss-2025/index.html')).find(n => n['@type'] === 'MusicEvent');
  assert.deepEqual(malle.performer.map(p => [p['@type'], p.name]), [['MusicGroup', 'La Malle'], ['MusicGroup', 'Ariel Weiss']]);
});

test('Accueil : ancres historiques, liens dons/réseaux et maillage interne (T19)', () => {
  const home = A.files.get('index.html');
  for (const id of ['a-la-une', 'sessions', 'festival', 'histoire', 'soutien', 'contact', 'jazz', 'session-1']) {
    assert.ok(home.includes(`id="${id}"`), `ancre #${id} manquante`);
  }
  assert.ok(home.includes('https://www.helloasso.com/associations/culture-louvres-et-alentours"'));
  assert.ok(home.includes('https://www.instagram.com/hoppymusic_festival/'));
  assert.ok(home.includes('https://www.facebook.com/hoppymusicfestival'));
  for (const p of ['/sessions/jazz-2026/', '/festival/2026/', '/festival/2024/', '/agenda/', '/qui-sommes-nous/']) {
    assert.ok(home.includes(`href="${p}"`), `lien interne ${p} manquant`);
  }
});

test('Navigation commune : tab bar 5 onglets, pied de page « Qui sommes-nous », aucun lien /association/', () => {
  for (const p of [...pagesOf(A.files), '404.html']) {
    const page = A.files.get(p);
    const tabbar = /<nav class="tabbar"[\s\S]*?<\/nav>/.exec(page)[0];
    assert.deepEqual([...tabbar.matchAll(/<span class="tab-label">([^<]+)<\/span>/g)].map(m => m[1]), ['Accueil', 'Agenda', 'Sessions', 'Festival', 'Nous'], p);
    assert.match(page, /<footer[\s\S]*href="\/qui-sommes-nous\/"[^>]*>Qui sommes-nous<\/a>/, p);
    assert.ok(!page.includes('href="/association'), `${p} : lien vers l’ancienne URL`);
  }
});

test('Crawl des liens internes : aucune cible manquante', () => {
  for (const [p, c] of A.files) {
    if (!p.endsWith('.html')) continue;
    for (const [, href] of c.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const rel = decodeURIComponent(href.endsWith('/') ? href.slice(1) + 'index.html' : href.slice(1));
      assert.ok(A.files.has(rel) || existsSync(join(A.outDir, rel)), `${p} → ${href} introuvable`);
    }
    for (const [, set] of c.matchAll(/srcset="([^"]+)"/g)) {
      for (const src of set.split(',').map(s => s.trim().split(' ')[0])) assert.ok(existsSync(join(A.outDir, decodeURIComponent(src.slice(1)))), `${p} → ${src} introuvable`);
    }
  }
});

test('Transitions : ClientRouter présent partout, noms d’éléments partagés uniques par page', () => {
  for (const p of [...pagesOf(A.files), '404.html']) {
    const page = A.files.get(p);
    assert.ok(page.includes('<meta name="astro-view-transitions-enabled" content="true">'), `${p} sans ClientRouter`);
    const names = [...page.matchAll(/view-transition-name: ([\w-]+)/g)].map(m => m[1]);
    assert.equal(new Set(names).size, names.length, `${p} : view-transition-name en double (${names})`);
  }
  // Carte (hub) → hero (page) : même nom
  assert.ok(A.files.get('sessions/index.html').includes('view-transition-name: event-jazz-2026'));
  assert.match(A.files.get('sessions/jazz-2026/index.html'), /class="ev-hero-media" style="view-transition-name: event-jazz-2026[^"]*"/, 'le cadre du hero (photo + voile) porte le nom partagé');
});

test('AC-14 — aucun nom de scène reconstitué (festival 2026) dans le HTML généré', () => {
  for (const [p, c] of A.files) {
    for (const bad of ['Bbeennjjaammiinn', 'Marcelle Julien Off', 'Emberdrive Band']) assert.ok(!c.includes(bad), `${p} contient « ${bad} »`);
  }
});

test('Textes : plus de « annuel », « plusieurs scènes », « bar, brasserie, gymnase », « Souvent gratuites »', () => {
  const { events } = loadData();
  const data = JSON.stringify(events);
  for (const bad of ['annuel', 'Chaque année', 'plusieurs scènes', 'si nombreux', 'collaboration avec']) assert.ok(!data.includes(bad), bad);
  for (const [p, c] of A.files) {
    for (const bad of ['annuel', 'Chaque année', 'plusieurs scènes', 'bar, brasserie', 'Souvent gratuites']) assert.ok(!c.includes(bad), `${p} : « ${bad} »`);
  }
});

test('vercel.json : framework Astro, build npm, dist, trailingSlash, redirection /association/ → /qui-sommes-nous/', () => {
  const v = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
  assert.equal(v.framework, 'astro');
  assert.equal(v.buildCommand, 'npm run build');
  assert.equal(v.outputDirectory, 'dist');
  assert.equal(v.installCommand, 'npm ci');
  assert.equal(v.trailingSlash, true);
  for (const source of ['/association', '/association/']) {
    const r = v.redirects.find(x => x.source === source);
    assert.ok(r, `redirection ${source} manquante`);
    assert.equal(r.destination, '/qui-sommes-nous/');
    assert.equal(r.permanent, true);
  }
});

test('T14 — HTTP (comportement Vercel) : 404 réel, pages 200, sans slash 308, robots en text/plain', async () => {
  const r404 = await fetch(origin + '/page-inexistante/');
  assert.equal(r404.status, 404);
  assert.ok((await r404.text()).includes('Page introuvable'));
  for (const p of pagesOf(A.files)) {
    const res = await fetch(origin + '/' + p.replace(/index\.html$/, ''));
    assert.equal(res.status, 200, p);
  }
  const redir = await fetch(origin + '/sessions/jazz-2026', { redirect: 'manual' });
  assert.equal(redir.status, 308);
  assert.equal(redir.headers.get('location'), '/sessions/jazz-2026/');
  const robots = await fetch(origin + '/robots.txt');
  assert.match(robots.headers.get('content-type'), /text\/plain/);
});

const archivesOf = agenda => agenda.split(/>Archives</)[1] || '';

test('T02 / T03 — Jazz à 17h00 puis à 00h30 : en cours partout, pas d’archivage à minuit', () => {
  for (const [label, X] of [['17h00', E], ['00h30', F]]) {
    const home = text(X.files.get('index.html'));
    assert.ok(home.includes('En ce moment'), `${label} : accueil sans « En ce moment »`);
    assert.ok(home.includes('Hoppy Music Session Jazz, 21 novembre 2026'), label);
    const jazz = X.files.get('sessions/jazz-2026/index.html');
    assert.ok(text(jazz).includes('En cours'), `${label} : page Jazz sans « En cours »`);
    assert.ok(!/s(’|'|&#39;)est tenue/.test(jazz), `${label} : Jazz déjà présentée au passé`);
    // Vente ouverte jusqu'à la fin (1h) : CTA présent, retiré côté navigateur à 1h (data-hide-after).
    assert.match(jazz, /<a href="[^"]*hoppy-music-session-jazz[^"]*"[^>]*data-hide-after="2026-11-22T00:00:00.000Z"/);
    const ev = ldNodes(jazz).find(n => n['@type'] === 'MusicEvent');
    assert.equal(ev.eventStatus, 'https://schema.org/EventScheduled');
    assert.ok(X.files.get('llms.txt').includes('## Prochains rendez-vous\n\n- [Hoppy Music Session #4 : Jazz]'), label);
    assert.ok(!archivesOf(X.files.get('agenda/index.html')).includes('/sessions/jazz-2026/'), `${label} : Jazz déjà dans les archives`);
  }
});

test('T04 — Jazz à 01h00 le 22/11 : terminé, aucune vente, archives', () => {
  const jazz = G.files.get('sessions/jazz-2026/index.html');
  assert.ok(!jazz.includes('Réserver ma place'));
  assert.ok(/s(’|'|&#39;)est tenue/.test(jazz), 'récapitulatif au passé attendu');
  assert.equal(ldNodes(jazz).find(n => n['@type'] === 'MusicEvent').offers, undefined);
  const home = G.files.get('index.html');
  assert.ok(!text(home).includes('En ce moment'));
  assert.ok(!home.includes('hoppy-music-session-jazz'), 'lien de réservation Jazz encore présent');
  assert.ok(G.files.get('llms.txt').includes('## Prochains rendez-vous\n\n- Aucune date confirmée pour le moment : l\'agenda 2027 est à venir.'));
  assert.ok(archivesOf(G.files.get('agenda/index.html')).includes('/sessions/jazz-2026/'));
});

test('SEO — toutes les pages : description unique, og:image = photo réelle, fil d’Ariane visible et balisé', () => {
  const descs = new Set();
  for (const p of pagesOf(A.files)) {
    const page = A.files.get(p);
    const desc = /<meta name="description" content="([^"]+)"/.exec(page)[1];
    assert.ok(!descs.has(desc), `${p} : meta description en double`);
    descs.add(desc);
    const og = /<meta property="og:image" content="([^"]+)"/.exec(page)[1];
    assert.match(og, /^https:\/\/www\.hoppymusic\.fr\/assets\/images\/(events|team)\/[^"]+\.jpg$/, `${p} : og:image ${og}`);
    assert.ok(!/affiche|poster|logo/i.test(og), `${p} : og:image doit être une photo, pas une affiche (${og})`);
    if (p === 'index.html') continue;
    assert.match(page, /<nav class="breadcrumb" aria-label="Fil d'Ariane">/, `${p} : fil d’Ariane visible manquant`);
    assert.ok(ldNodes(page).some(n => n['@type'] === 'BreadcrumbList'), `${p} : BreadcrumbList manquant`);
  }
});

test('T16 — URL avec paramètres UTM : 200 et canonical sans paramètres', async () => {
  const res = await fetch(origin + '/sessions/jazz-2026/?utm_source=instagram&utm_medium=social');
  assert.equal(res.status, 200);
  assert.equal(canonical(await res.text()), `${BASE}/sessions/jazz-2026/`);
});

test('Accessibilité (HTML statique) : images dimensionnées, hero prioritaire, pas d’aria-label sur un paragraphe', () => {
  for (const p of [...pagesOf(A.files), '404.html']) {
    const page = A.files.get(p);
    const imgs = [...page.matchAll(/<img\b[^>]*>/g)].map(m => m[0]).filter(t => !t.includes('data-lb-img'));
    for (const img of imgs) {
      assert.match(img, /\salt[=\s>]/, `${p} : img sans alt ${img.slice(0, 80)}`);
      assert.match(img, /\swidth="\d+"/, `${p} : img sans width ${img.slice(0, 80)}`);
      assert.match(img, /\sheight="\d+"/, `${p} : img sans height ${img.slice(0, 80)}`);
    }
    for (const img of imgs.filter(t => t.includes('fetchpriority="high"'))) assert.ok(!img.includes('loading="lazy"'), `${p} : image LCP en lazy`);
    assert.ok(!/<p\b[^>]*\saria-label=/.test(page), `${p} : aria-label sur un <p>`);
    // Nom accessible = texte visible (WCAG 2.5.3) : pas d'aria-label sur les liens « IG » / « FB ».
    assert.ok(!/class="footer-social-link"[^>]*aria-label=/.test(page), `${p} : aria-label sur un lien réseau du pied de page`);
  }
});

test('SEO : FAQPage lue dans le HTML d’Infos pratiques, image de partage horizontale avec dimensions', () => {
  const raw = A.files.get('infos-pratiques/index.html');
  const faq = ldNodes(raw).find(n => n['@type'] === 'FAQPage');
  assert.ok(faq, 'FAQPage présent');
  assert.equal(faq.mainEntity.length, (raw.match(/<details class="faq-item"/g) || []).length);
  for (const q of faq.mainEntity) {
    assert.match(q.name, / \?$/, 'question avec espace avant « ? »');
    assert.ok(q.acceptedAnswer.text.length > 20 && !/[<>]/.test(q.acceptedAnswer.text));
  }
  for (const p of ['index.html', 'mentions-legales/index.html']) {
    const h = A.files.get(p);
    const w = Number(/og:image:width" content="(\d+)/.exec(h)?.[1]);
    const ht = Number(/og:image:height" content="(\d+)/.exec(h)?.[1]);
    assert.ok(w > ht, `${p} : image de partage horizontale`);
  }
});
