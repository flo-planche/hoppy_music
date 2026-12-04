// Envoi automatique sur OpenAgenda des événements modifiés (lancé par .github/workflows/openagenda.yml).
//
//   node scripts/openagenda-sync.mjs <events.json d'avant>          liste ce qui serait envoyé
//   node scripts/openagenda-sync.mjs <events.json d'avant> --send   envoie (clé dans l'environnement)
//
// Envoyé : un événement publié, pas terminé, pas marqué "openagenda": false, nouveau ou dont un
// champ a changé (le champ openagenda lui-même ne compte pas, pour ne pas boucler sur l'uid écrit
// en retour). Chaque envoi passe par scripts/event-openagenda.mjs, qui écrit l'uid dans events.json.
import { pathToFileURL } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { readJson, parseArgs, fail } from './event-lib.mjs';
import { toInstant } from '../src/lib/events.mjs';

const comparable = e => JSON.stringify({ ...e, openagenda: undefined });

/** Ids à envoyer, en comparant les événements d'avant et d'après. */
export function eventsToSync(before, after, now = Date.now()) {
  const prev = new Map(before.map(e => [e.id, e]));
  return after
    .filter(e => e.publication === 'published' && e.openagenda !== false)
    .filter(e => e.endDate && toInstant(e.endDate) > now)
    .filter(e => !prev.has(e.id) || comparable(prev.get(e.id)) !== comparable(e))
    .map(e => e.id);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const prevFile = args._[0];
  if (!prevFile) fail('Usage : node scripts/openagenda-sync.mjs <events.json d\'avant> [--send]');
  const before = existsSync(prevFile) ? (JSON.parse(readFileSync(prevFile, 'utf8') || '{}').events || []) : [];
  const ids = eventsToSync(before, readJson('events.json').events);
  if (!ids.length) { console.log('OpenAgenda : aucun événement à venir modifié.'); return; }
  console.log(`OpenAgenda : ${ids.join(', ')}`);
  if (!args.send) return;
  for (const id of ids) execFileSync(process.execPath, ['scripts/event-openagenda.mjs', id, '--send'], { stdio: 'inherit' });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
