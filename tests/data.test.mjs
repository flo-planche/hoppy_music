// Tests des données enrichies (E0-S2) : champs ajoutés, validation, manifeste photos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { validateEvents, validatePhotos } from '../src/lib/events.mjs';
import { loadData, ROOT, validateData, readNow } from '../src/lib/data.mjs';
import { lcfirst } from '../src/lib/text.mjs';

const { events, photos } = loadData();
const byId = id => events.find(e => e.id === id);
const fileExists = src => existsSync(join(ROOT, 'public', src.replace(/^\//, '')));
const base = { id: 'x', slug: 'x', kind: 'session', publication: 'published', status: 'scheduled', title: 'X', startDate: '2027-03-06T19:00:00+01:00', endDate: '2027-03-06T23:00:00+01:00' };
const errs = e => validateEvents([{ ...base, ...e }]);

test('Manifeste photos réel valide (fichiers, alt, dimensions, artistes programmés)', () => {
  assert.deepEqual(validatePhotos(photos, events, fileExists), []);
});

test('Faits sourcés fusionnés (seo-geo-strategy §5)', () => {
  const s1 = byId('session-2025-ecouen');
  assert.equal(s1.doorTime, '2025-04-18T20:00:00+02:00');
  assert.equal(s1.startDate, '2025-04-18T20:30:00+02:00');
  assert.equal(s1.venue.postalCode, '95440');
  assert.equal(s1.isAccessibleForFree, true);
  assert.equal(byId('session-2026-roller').endDate, '2026-05-24T02:00:00+02:00');
  assert.equal(byId('session-2026-roller').practicalInfo.rules.length, 4);
  assert.deepEqual(byId('session-2026-jazz').performers.map(p => p.name), ['Guillaume Viollet', 'Platband', 'Tony Bird & Friends', 'Yepa Quartet', 'Random DJ Crew']);
  const fest = byId('festival-2026');
  assert.ok(fest.performers.every(p => p.instagram && !p.name.startsWith('@')), 'festival 2026 : noms de scène + lien Instagram (validé le 02/12/2026)');
  assert.ok(!fest.isAccessibleForFree, 'gratuité partielle : jamais isAccessibleForFree');
  // V18 levée le 02/12/2026 : Randomprogression est le même artiste (Session #2 et festival 2026).
  assert.equal(byId('session-2025-louvres').performers.find(p => p.name === 'Randomprogression').instagram, 'https://www.instagram.com/randomprogression/');
});

test('Validation : doorTime', () => {
  assert.deepEqual(errs({ doorTime: '2027-03-06T18:30:00+01:00' }), []);
  assert.ok(errs({ doorTime: '2027-03-06T19:30:00+01:00' }).some(m => m.includes('précéder')));
  assert.ok(errs({ doorTime: '2027-03-06T18:30:00+02:00' }).some(m => m.includes('décalage')));
  assert.ok(errs({ doorTime: '2027-03-06' }).some(m => m.includes('date-heure')));
});

test('Validation : performers (type, instagram, champs inconnus, doublons)', () => {
  assert.deepEqual(errs({ performers: [{ name: 'A', type: 'MusicGroup', instagram: 'https://www.instagram.com/a.b_c/', slot: '20h–21h', description: 'Trio.' }] }), []);
  assert.ok(errs({ performers: [{ name: 'A', type: 'Band' }] }).some(m => m.includes('type')));
  assert.ok(errs({ performers: [{ name: 'A', instagram: '@a' }] }).some(m => m.includes('instagram')));
  assert.ok(errs({ performers: [{ name: 'A', sameAs: [] }] }).some(m => m.includes('inconnu')));
  assert.ok(errs({ performers: [{ name: 'A' }, { name: 'a' }] }).some(m => m.includes('double')));
  assert.ok(errs({ performers: [{ style: 'x' }] }).some(m => m.includes('sans nom')));
});

test('Validation : practicalInfo, externalLinks, isAccessibleForFree, images sans alt', () => {
  assert.ok(errs({ practicalInfo: { wifi: 'oui' } }).some(m => m.includes('practicalInfo.wifi')));
  assert.ok(errs({ practicalInfo: { rules: [] } }).some(m => m.includes('rules')));
  assert.ok(errs({ externalLinks: [{ label: 'X', url: 'http://x' }] }).some(m => m.includes('lien externe')));
  assert.ok(errs({ isAccessibleForFree: true, offers: [{ label: 'Entrée', price: 5, currency: 'EUR' }] }).some(m => m.includes('isAccessibleForFree')));
  assert.ok(errs({ images: [{ src: '/a.jpg', alt: '' }] }).some(m => m.includes('alt')));
  assert.ok(errs({ seoTitle: '' }).some(m => m.includes('seoTitle')));
});

test('Validation du manifeste : alt manquant, artiste hors programmation, affiche en hero', () => {
  const ev = [{ ...base, id: 'e', performers: [{ name: 'Plat Band' }] }];
  const ok = { src: '/a.jpg', width: 10, height: 10, alt: 'Scène', subject: 'scene' };
  assert.deepEqual(validatePhotos({ e: [ok, { ...ok, performer: 'PLAT BAND' }] }, ev), []);
  assert.ok(validatePhotos({ e: [{ ...ok, alt: '' }] }, ev).some(m => m.includes('alt')));
  assert.ok(validatePhotos({ e: [{ ...ok, performer: 'Inconnu' }] }, ev).some(m => m.includes('absent')));
  assert.ok(validatePhotos({ e: [{ ...ok, subject: 'affiche', heroCandidate: true }] }, ev).some(m => m.includes('affiche')));
  assert.ok(validatePhotos({ zzz: [ok] }, ev).some(m => m.includes('aucun événement')));
  assert.ok(validatePhotos({ e: [ok] }, ev, () => false).some(m => m.includes('introuvable')));
});

test('Validation complète au build (événements, manifeste, images) et horloge HOPPY_NOW', () => {
  assert.deepEqual(validateData({ events, photos }), []);
  const broken = events.map(e => (e.id === 'session-2026-jazz' ? { ...e, images: [{ src: '/assets/images/absente.jpg', alt: 'x' }] } : e));
  assert.ok(validateData({ events: broken, photos }).some(m => m.includes('absente.jpg')));
  const saved = process.env.HOPPY_NOW;
  process.env.HOPPY_NOW = '2026-12-01T12:00:00+01:00';
  assert.equal(readNow(), Date.parse('2026-12-01T12:00:00+01:00'));
  process.env.HOPPY_NOW = 'pas une date';
  assert.throws(() => readNow(), /HOPPY_NOW invalide/);
  if (saved === undefined) delete process.env.HOPPY_NOW; else process.env.HOPPY_NOW = saved;
});

test('lcfirst garde les sigles (« UK garage », « DJ set »)', () => {
  assert.equal(lcfirst('UK garage'), 'UK garage');
  assert.equal(lcfirst('DJ set'), 'DJ set');
  assert.equal(lcfirst('Électro'), 'électro');
  assert.equal(lcfirst(''), '');
});

test('Poids des photos : rien au-delà de 500 Ko, variantes 800 px déclarées', () => {
  const dir = join(ROOT, 'public', 'assets', 'images');
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(join(d, f.name)) : [join(d, f.name)]));
  for (const f of walk(dir).filter(f => /\.(jpe?g|png|webp)$/i.test(f))) {
    assert.ok(statSync(f).size <= 500 * 1024, `${f} : ${Math.round(statSync(f).size / 1024)} Ko`);
  }
  for (const f of ['festival-2024/1.jpg', 'festival-2024/5.jpg']) {
    assert.ok(statSync(join(dir, 'events', f)).size <= 300 * 1024, `${f} trop lourd`);
  }
  for (const list of Object.values(photos).filter(Array.isArray)) {
    for (const p of list) if (p.width > 800 && !/affiche/.test(p.src)) assert.ok(p.src800, `${p.src} : variante 800 px manquante`);
  }
});
