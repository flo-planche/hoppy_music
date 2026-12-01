// Chargement et validation des données (data/*.json) à l'exécution du build.
// Un jeu de données invalide fait échouer `astro build` (message détaillé).
//
// Horloge : HOPPY_NOW (ISO 8601) si défini, sinon l'heure du build.
// HOPPY_DATA_DIR : dossier de données alternatif (tests uniquement).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { validateEvents, validatePhotos } from './events.mjs';
import { ctx } from './context.mjs';

export const ROOT = process.cwd();
const PUBLIC_DIR = join(ROOT, 'public');

export function dataDir() {
  return process.env.HOPPY_DATA_DIR || join(ROOT, 'data');
}

export function readNow() {
  const raw = process.env.HOPPY_NOW;
  if (!raw) return Date.now();
  const t = Date.parse(raw);
  if (Number.isNaN(t)) throw new Error(`HOPPY_NOW invalide : « ${raw} » (attendu : date ISO, ex. 2026-12-01T12:00:00+01:00)`);
  return t;
}

/** Fichier public (chemin d'URL « /assets/… ») présent dans public/ ? */
export const publicFileExists = src => existsSync(join(PUBLIC_DIR, decodeURIComponent(src.replace(/^\//, ''))));

export function loadData(dir = dataDir()) {
  const read = f => JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const site = read('site.json');
  const { events } = read('events.json');
  const photos = existsSync(join(dir, 'photos.json')) ? read('photos.json') : {};
  return { site, events, photos };
}

export function validateData({ events, photos }) {
  const errors = [...validateEvents(events), ...validatePhotos(photos, events, publicFileExists)];
  for (const e of events) {
    for (const img of [...(e.poster ? [e.poster] : []), ...(e.images || [])]) {
      if (img?.src && !publicFileExists(img.src)) errors.push(`événement « ${e.id} » : image introuvable ${img.src}`);
    }
  }
  return errors;
}

let cache = null;

/**
 * Contexte de rendu partagé par toutes les pages : données validées + helpers
 * de présentation, calculés une fois par build (relus à chaque appel en dev).
 */
export function getSite() {
  if (cache && !import.meta.env?.DEV) return cache;
  const data = loadData();
  const errors = validateData(data);
  if (errors.length) throw new Error('Données invalides (data/*.json) :\n - ' + errors.join('\n - '));
  cache = ctx(data.site, data.events, readNow(), data.photos);
  return cache;
}
