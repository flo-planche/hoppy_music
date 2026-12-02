// Tests unitaires de la logique temporelle (horloge injectée, indépendants de la date réelle).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  temporalState, ticketState, isActive, validateEvents, endInstant, toInstant,
  formatHours, parisOffsetMinutes, upcomingEvents, pastEvents, unannouncedEvents, hasPage,
} from '../src/lib/events.mjs';
import { loadData } from '../src/lib/data.mjs';
import { snapshotData } from './snapshot.mjs';

// Données figées au 01/12/2026 (événements ajoutés ensuite exclus, voir tests/snapshot.mjs).
const { events } = snapshotData();
const jazz = events.find(e => e.id === 'session-2026-jazz');
const at = iso => Date.parse(iso);

test('T01 — Jazz à 16h59 le 21/11 : à venir, CTA car vente ouverte', () => {
  const now = at('2026-11-21T16:59:00+01:00');
  assert.equal(temporalState(jazz, now), 'upcoming');
  assert.equal(ticketState(jazz, now), 'open');
  assert.equal(isActive(jazz, now), true);
});

test('T02 — Jazz à 17h00 : en cours, toujours actif', () => {
  const now = at('2026-11-21T17:00:00+01:00');
  assert.equal(temporalState(jazz, now), 'ongoing');
  assert.equal(isActive(jazz, now), true);
});

test('T03 — Jazz à 00h30 le 22/11 : en cours (pas d’archivage à minuit)', () => {
  assert.equal(temporalState(jazz, at('2026-11-22T00:30:00+01:00')), 'ongoing');
});

test('T04 — Jazz à 01h00 le 22/11 puis le 01/12 : terminé, aucun CTA', () => {
  for (const iso of ['2026-11-22T01:00:00+01:00', '2026-12-01T12:00:00+01:00']) {
    const now = at(iso);
    assert.equal(temporalState(jazz, now), 'past');
    assert.equal(ticketState(jazz, now), 'none');
    assert.equal(isActive(jazz, now), false);
  }
  const now = at('2026-12-01T12:00:00+01:00');
  assert.ok(pastEvents(events, now).some(e => e.id === jazz.id));
  assert.ok(!upcomingEvents(events, now).some(e => e.id === jazz.id));
});

test('T05 — événement estival en +02:00 : calcul exact en Europe/Paris', () => {
  const summer = { id: 'ete', slug: 'ete', kind: 'session', publication: 'published', status: 'scheduled', title: 'Été', startDate: '2027-07-10T20:00:00+02:00', endDate: '2027-07-11T00:30:00+02:00' };
  assert.deepEqual(validateEvents([summer]), []);
  assert.equal(parisOffsetMinutes(toInstant(summer.startDate)), 120);
  assert.equal(formatHours(summer), '20h → 0h30');
  assert.equal(temporalState(summer, at('2027-07-10T18:00:00Z')), 'ongoing'); // 20h00 à Paris
  assert.equal(temporalState(summer, at('2027-07-10T17:59:00Z')), 'upcoming');
  // Un décalage d'hiver en plein été est refusé
  const wrong = { ...summer, startDate: '2027-07-10T20:00:00+01:00', endDate: '2027-07-11T00:30:00+01:00' };
  assert.ok(validateEvents([wrong]).some(e => e.includes('décalage de Paris')));
});

test('Règle sans heure de fin : date seule terminée le lendemain à 6h (Paris)', () => {
  // Événement fictif : le festival 2024 a maintenant ses horaires (14h → 2h).
  const { endDate: _, ...base } = events.find(e => e.id === 'festival-2024');
  const fest = { ...base, startDate: '2024-09-14' };
  assert.equal(new Date(endInstant(fest)).toISOString(), '2024-09-15T04:00:00.000Z');
  assert.equal(temporalState(fest, at('2024-09-15T05:59:00+02:00')), 'ongoing');
  assert.equal(temporalState(fest, at('2024-09-15T06:00:00+02:00')), 'past');
});

test('T06 — aucun événement futur confirmé au 01/12/2026 ; rien d’annoncé sans date', () => {
  const now = at('2026-12-01T12:00:00+01:00');
  assert.equal(upcomingEvents(events, now).length, 0);
  assert.deepEqual(unannouncedEvents(events, now), [], 'agenda 2027 à venir : aucun événement annoncé');
});

test('Saison attendue : année en cours jusqu’en août, suivante dès septembre (Paris)', async () => {
  const { ctx } = await import('../src/lib/context.mjs');
  const { site, photos } = snapshotData();
  const season = iso => ctx(site, events, at(iso), photos).season;
  assert.equal(season('2026-12-01T12:00:00+01:00'), 2027);
  assert.equal(season('2027-03-01T12:00:00+01:00'), 2027);
  assert.equal(season('2026-08-31T23:30:00+02:00'), 2026);
  assert.equal(season('2026-08-31T22:30:00Z'), 2027);
});

const base = { id: 'x', slug: 'x', kind: 'session', publication: 'published', status: 'scheduled', title: 'X', startDate: '2027-03-06T19:00:00+01:00', endDate: '2027-03-06T23:00:00+01:00', ticketing: { state: 'open', url: 'https://example.org/billets' } };
const before = at('2027-03-01T12:00:00+01:00');

test('T07 — annulé : statut visible, pas de CTA, pas compté comme prochain', () => {
  const e = { ...base, status: 'cancelled' };
  assert.equal(ticketState(e, before), 'cancelled');
  assert.equal(isActive(e, before), false);
  assert.equal(hasPage(e), true, 'URL conservée');
});

test('T08 — reporté sans nouvelle date : aucun faux prochain rendez-vous', () => {
  const e = { ...base, status: 'postponed' };
  assert.equal(temporalState(e, before), 'unannounced');
  assert.equal(isActive(e, before), false);
  assert.equal(ticketState(e, before), 'postponed');
});

test('T09 — reprogrammé : previousStartDate exigé, actif à la nouvelle date', () => {
  const e = { ...base, status: 'rescheduled' };
  assert.ok(validateEvents([e]).some(m => m.includes('previousStartDate')));
  const ok = { ...e, previousStartDate: '2027-02-06T19:00:00+01:00' };
  assert.deepEqual(validateEvents([ok]), []);
  assert.equal(isActive(ok, before), true);
});

test('T10 — complet ou vente non ouverte : pas de CTA « réserver »', () => {
  assert.equal(ticketState({ ...base, ticketing: { state: 'sold-out', url: base.ticketing.url } }, before), 'sold-out');
  assert.equal(ticketState({ ...base, ticketing: { state: 'not-announced' } }, before), 'not-announced');
  assert.equal(ticketState({ ...base, ticketing: { state: 'closed' } }, before), 'closed');
});

test('T11 — brouillon : exclu des listes publiques', () => {
  const draft = { ...base, publication: 'draft' };
  assert.equal(hasPage(draft), false);
  assert.equal(upcomingEvents([draft], before).length, 0);
});

test('Données réelles valides', () => {
  assert.deepEqual(validateEvents(loadData().events), []);
});

test('Empreinte des états (scripts/state-hash.mjs) : change quand Jazz se termine, stable sinon', async () => {
  const { computeStates, stateHash, monthBeat } = await import('../scripts/state-hash.mjs');
  const h = iso => stateHash(computeStates(events, at(iso)), monthBeat(at(iso)));
  assert.equal(h('2026-11-21T10:00:00+01:00'), h('2026-11-21T16:59:00+01:00'));
  assert.notEqual(h('2026-11-21T16:59:00+01:00'), h('2026-11-21T17:00:00+01:00'));
  assert.notEqual(h('2026-11-22T00:59:00+01:00'), h('2026-11-22T01:00:00+01:00'));
  assert.equal(h('2026-12-01T12:00:00+01:00'), h('2026-12-15T12:00:00+01:00'));
  // Battement mensuel (heure de Paris) : au moins un commit par mois, et au passage d'année.
  assert.notEqual(h('2026-12-31T23:59:00+01:00'), h('2027-01-01T00:00:00+01:00'));
  assert.equal(monthBeat(at('2026-11-30T23:30:00Z')), '2026-12');
  const jazzState = computeStates(events, at('2026-11-21T16:59:00+01:00')).find(s => s.id === jazz.id);
  assert.deepEqual(jazzState, { id: jazz.id, temporal: 'upcoming', ticket: 'open' });
});
