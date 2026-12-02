// Données « telles qu'au 1er décembre 2026 » pour les tests à horloge figée.
// Les tests décrivent le site à des instants précis de 2026 (billetterie Jazz ouverte, Jazz
// terminée, aucun événement à venir…). Un événement ajouté ensuite (npm run event:new) ne doit
// pas les casser : on retire du jeu de test les événements qui commencent après cette date ou
// qui n'en ont pas encore, avec leurs photos et leurs entrées de curation.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadData } from '../src/lib/data.mjs';
import { toInstant } from '../src/lib/events.mjs';

export const REFERENCE = '2026-12-01T12:00:00+01:00';

export function snapshotData() {
  const { site, events, photos } = loadData();
  const cutoff = toInstant(REFERENCE);
  // Billetterie fermée après coup (« closed » + url) : remise « open », son état pendant la
  // vente. Les tests à 16h59 le jour J vérifient le bouton « Réserver » ; après la fin de
  // l'événement, ticketState() la considère fermée de toute façon.
  const kept = events.filter(e => e.startDate && toInstant(e.startDate) <= cutoff)
    .map(e => (e.ticketing?.state === 'closed' && e.ticketing.url ? { ...e, ticketing: { ...e.ticketing, state: 'open' } } : e))
    // Corrections faites après le 01/12/2026 : datées du 01/12 pour ne pas tomber « dans le futur ».
    .map(e => (e.updatedAt > REFERENCE.slice(0, 10) ? { ...e, updatedAt: REFERENCE.slice(0, 10) } : e));
  const ids = new Set([...kept.map(e => e.id), 'benevoles']);
  const keptPhotos = Object.fromEntries(Object.entries(photos).filter(([k]) => k.startsWith('$') || ids.has(k)));
  const cur = site.curation || {};
  const keptSite = {
    ...site,
    curation: {
      ...cur,
      homeSlides: (cur.homeSlides || []).filter(k => ids.has(Array.isArray(k) ? k[0] : k)),
      intros: Object.fromEntries(Object.entries(cur.intros || {}).map(([name, pairs]) => [name, pairs.filter(([k]) => ids.has(k))])),
      homeFaces: (cur.homeFaces || []).filter(([k]) => ids.has(k)),
      footerStrip: (cur.footerStrip || []).filter(([k]) => ids.has(k)),
    },
  };
  return { site: keptSite, events: kept, photos: keptPhotos };
}

/** Écrit le jeu de données figé dans `dir` (pour HOPPY_DATA_DIR) et renvoie `dir`. */
export function writeSnapshot(dir, transform = d => d) {
  const d = transform(snapshotData());
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'events.json'), JSON.stringify({ events: d.events }));
  writeFileSync(join(dir, 'site.json'), JSON.stringify(d.site));
  writeFileSync(join(dir, 'photos.json'), JSON.stringify(d.photos));
  return dir;
}
