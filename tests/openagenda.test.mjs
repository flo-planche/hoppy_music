// Conversion d'un événement vers l'API OpenAgenda v2 (aucun appel réseau).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toOpenAgenda, toLocation, noDash } from '../scripts/event-openagenda.mjs';
import { validateEvents } from '../src/lib/events.mjs';
import { snapshotData } from './snapshot.mjs';

const { site, events, photos } = snapshotData();
const jazz = events.find(e => e.id === 'session-2026-jazz');

test('OA01 — Jazz : champs obligatoires, limites de longueur, liens absolus', () => {
  const d = toOpenAgenda(jazz, { site, photos, locationUid: 123 });
  assert.equal(d.title.fr, 'Hoppy Music Session #4 : Jazz');
  assert.ok(d.title.fr.length <= 140);
  assert.ok(d.description.fr.length > 0 && d.description.fr.length <= 200);
  assert.ok(d.conditions.fr.length <= 255);
  assert.ok(d.keywords.fr.join(',').length <= 255);
  assert.deepEqual(d.timings, [{ begin: jazz.startDate, end: jazz.endDate }]);
  assert.equal(d.locationUid, 123);
  assert.equal(d.canonicalUrl, 'https://www.hoppymusic.fr/sessions/jazz-2026/');
  assert.match(d.image.url, /^https:\/\/www\.hoppymusic\.fr\/assets\/images\/events\/session-2026-jazz\//);
  // Billetterie ouverte (jeu figé au 01/12/2026) : lien HelloAsso.
  assert.deepEqual(d.registration, [jazz.ticketing.url]);
});

test('OA02 — aucun tiret long ni demi-cadratin dans les textes envoyés', () => {
  for (const e of events.filter(x => x.endDate && x.venue)) {
    const d = toOpenAgenda(e, { site, photos, locationUid: 1 });
    const text = JSON.stringify([d.title, d.description, d.longDescription, d.conditions, d.keywords]);
    assert.doesNotMatch(text, /[—–]/, e.id);
  }
  assert.equal(noDash('20h–22h'), '20h-22h');
});

test('OA03 — lieu : nom, adresse complète et clé externe stable', () => {
  const l = toLocation(jazz);
  assert.equal(l.extId, 'espace-culturel-bernard-dague-louvres');
  assert.equal(l.data.address, '4 rue du 8 Mai 1945, 95380 Louvres, France');
  assert.equal(l.data.countryCode, 'FR');
});

test('OA04 — statut : annulé → 6, complet → 5', () => {
  assert.equal(toOpenAgenda({ ...jazz, status: 'cancelled' }, { site, photos }).status, 6);
  assert.equal(toOpenAgenda({ ...jazz, ticketing: { state: 'sold-out' } }, { site, photos }).status, 5);
});

test('OA05 — champ openagenda accepté s\'il est bien formé', () => {
  assert.deepEqual(validateEvents([{ ...jazz, openagenda: { agenda: 1, uid: 2 } }]), []);
  assert.equal(validateEvents([{ ...jazz, openagenda: { uid: '2' } }]).length, 1);
});

test('event:kit : textes de diffusion tirés des données, sans tiret long ni fait manquant caché', async () => {
  const { buildKit } = await import('../scripts/event-kit.mjs');
  const { loadData } = await import('../src/lib/data.mjs');
  const { site, events } = loadData();
  const jazz = events.find(e => e.id === 'session-2026-jazz');
  const kit = buildKit(jazz, site, Date.parse('2026-10-01T12:00:00+02:00'));
  assert.ok(!/[—–]/.test(kit), 'aucun tiret long');
  assert.ok(kit.includes('https://www.hoppymusic.fr/sessions/jazz-2026/'));
  assert.ok(kit.includes('organise la Hoppy Music Session #4 : Jazz'));
  assert.ok(kit.includes(site.brand.googleReviews));
  assert.ok(kit.includes('Entrée 5 €'));
  assert.ok(!kit.includes('date passée'), 'calendrier calculé depuis le 1er octobre');
  const bare = buildKit({ ...jazz, venue: null, priceText: undefined }, site);
  assert.match(bare, /À compléter avant diffusion :[\s\S]*lieu \(venue\)[\s\S]*tarifs \(priceText\)/);
});

test('OpenAgenda automatique : seuls les événements publiés, à venir et modifiés partent', async () => {
  const { eventsToSync } = await import('../scripts/openagenda-sync.mjs');
  const now = Date.parse('2026-10-01T12:00:00+02:00');
  const base = { ...jazz, publication: 'published' };
  assert.deepEqual(eventsToSync([base], [base], now), [], 'inchangé');
  assert.deepEqual(eventsToSync([base], [{ ...base, priceText: 'Entrée 6 €' }], now), [jazz.id], 'modifié');
  assert.deepEqual(eventsToSync([], [base], now), [jazz.id], 'nouveau');
  assert.deepEqual(eventsToSync([base], [{ ...base, openagenda: { agenda: 1, uid: 2 } }], now), [], 'uid écrit en retour : pas de boucle');
  assert.deepEqual(eventsToSync([], [{ ...base, openagenda: false }], now), [], 'fiche gérée à la main');
  assert.deepEqual(eventsToSync([], [{ ...base, publication: 'draft' }], now), [], 'brouillon');
  assert.deepEqual(eventsToSync([], [base], Date.parse('2026-12-01T12:00:00+01:00')), [], 'terminé');
  assert.deepEqual(validateEvents([{ ...jazz, openagenda: false }]), []);
});
