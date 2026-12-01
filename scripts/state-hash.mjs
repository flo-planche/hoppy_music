#!/usr/bin/env node
// Empreinte des états temporels des événements à l'heure courante (HOPPY_NOW sinon maintenant) :
// id + état temporel (à venir / en cours / passé…) + état de billetterie, pour chaque événement publié.
//
// Le workflow horaire (.github/workflows/site.yml) lance `node scripts/state-hash.mjs --write` :
// data/build-state.json n'est réécrit que si l'empreinte change ; le commit qui s'ensuit sur main
// déclenche le rebuild Vercel, et le HTML statique bascule (CTA retiré, archive, JSON-LD…).
//
// Battement mensuel : l'empreinte inclut aussi l'année-mois de Paris (« 2026-12 »). Un commit a donc
// lieu au moins une fois par mois, ce qui garde le dépôt actif (GitHub suspend les crons après
// 60 jours sans activité) et rebâtit le site au changement d'année (copyright du pied de page).
//
// Usage : node scripts/state-hash.mjs [--write]   → affiche l'empreinte ; code 0.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData, readNow, dataDir } from '../src/lib/data.mjs';
import { parisParts, publishedEvents, temporalState, ticketState } from '../src/lib/events.mjs';

export function computeStates(events, now) {
  return publishedEvents(events).map(e => ({ id: e.id, temporal: temporalState(e, now), ticket: ticketState(e, now) }));
}

/** Année-mois à Paris (« 2026-12 »). */
export function monthBeat(now) {
  const p = parisParts(now);
  return `${p.y}-${String(p.mo).padStart(2, '0')}`;
}

export function stateHash(states, beat) {
  return createHash('sha256').update(JSON.stringify({ beat, states })).digest('hex').slice(0, 16);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { events } = loadData();
  const now = readNow();
  const states = computeStates(events, now);
  const beat = monthBeat(now);
  const hash = stateHash(states, beat);
  const file = join(dataDir(), 'build-state.json');
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).hash : null;
  console.log(`empreinte ${hash}${previous === hash ? ' (inchangée)' : previous ? ` (avant : ${previous})` : ''}`);
  if (process.argv.includes('--write') && previous !== hash) {
    const body = {
      $comment: "Généré par scripts/state-hash.mjs (workflow horaire). Un changement d'empreinte = un événement a changé d'état : le commit déclenche le rebuild Vercel. Ne pas modifier à la main.",
      hash,
      beat,
      states,
    };
    writeFileSync(file, JSON.stringify(body, null, 2) + '\n');
    console.log(`écrit ${file}`);
  }
}
