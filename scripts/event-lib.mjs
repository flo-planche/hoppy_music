// Outils partagés des scripts d'événement (event-new, event-photos, event-check).
// Les fichiers JSON sont relus et réécrits tels quels (indentation 2, UTF-8, fin de ligne LF).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir } from '../src/lib/data.mjs';
import { parisLocalToUtc, parisOffsetMinutes } from '../src/lib/events.mjs';

export const DATA = dataDir();
export const file = name => join(DATA, name);
export const readJson = name => JSON.parse(readFileSync(file(name), 'utf8'));
export const writeJson = (name, value) => writeFileSync(file(name), JSON.stringify(value, null, 2) + '\n', 'utf8');

/** « Nuit électronique » → « nuit-electronique ». */
export function slugify(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Date-heure de Paris au format des données : 2027-03-06T19:00:00+01:00 (décalage été/hiver calculé). */
export function parisIso(date, time) {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const off = parisOffsetMinutes(parisLocalToUtc(y, mo, d, h, mi));
  const sign = off < 0 ? '-' : '+';
  const pad = n => String(n).padStart(2, '0');
  return `${date}T${pad(h)}:${pad(mi)}:00${sign}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
}

/** Lendemain d'une date AAAA-MM-JJ. */
export function nextDay(date) {
  const t = new Date(`${date}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

/** Arguments « --cle valeur » et « --drapeau » ; le reste dans `_`. */
export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}
