// Crée un événement en brouillon dans data/events.json (+ sa place dans data/photos.json et
// son dossier d'images). Identifiant, URL, numéro d'édition, titre et décalage horaire de Paris
// sont calculés ; rien n'est inventé : les champs inconnus restent absents et
// `npm run event:check` liste ce qu'il reste à remplir.
//
//   npm run event:new -- --kind session --theme "Électro" --date 2027-03-06 --start 19:00 --end 01:00 --venue "Gymnase Jean Colignon"
//   npm run event:new -- --kind festival --date 2027-09-11 --start 15:00 --end 02:00
//   npm run event:new -- --kind festival --year 2027          (annonce sans date ni page)
//
// Options : --venue <nom d'un lieu déjà utilisé, adresse recopiée> ou --venue <nom> --city <ville>
// [--street …] [--postal …] ; --slug pour imposer la fin d'URL ; --dry pour afficher sans écrire.
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJson, writeJson, slugify, parisIso, nextDay, parseArgs, today, fail } from './event-lib.mjs';

const args = parseArgs(process.argv.slice(2));
const kind = args.kind;
if (kind !== 'session' && kind !== 'festival') fail('Préciser --kind session ou --kind festival.');

const data = readJson('events.json');
const events = data.events;
const photos = readJson('photos.json');

const sameKind = events.filter(e => e.kind === kind);
const edition = Math.max(0, ...sameKind.map(e => e.edition || 0)) + 1;
const ord = n => (n === 1 ? '1ʳᵉ' : `${n}ᵉ`);

// --- Date ---------------------------------------------------------------------------------
const date = args.date;
if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('--date attendue au format AAAA-MM-JJ.');
if (!date && !(kind === 'festival' && args.year)) fail('Préciser --date AAAA-MM-JJ (ou, pour un festival annoncé sans date, --year AAAA).');
const year = date ? Number(date.slice(0, 4)) : Number(args.year);
const time = v => (typeof v === 'string' && /^\d{1,2}:\d{2}$/.test(v) ? v.padStart(5, '0') : null);
const start = time(args.start);
const end = time(args.end);
if (args.start && !start) fail('--start attendu au format HH:MM.');
if (args.end && !end) fail('--end attendu au format HH:MM.');
if (end && !start) fail('--end exige --start.');

// --- Nommage (mêmes conventions que les éditions existantes) -------------------------------
let id, slug, title, shortTitle, theme;
if (kind === 'session') {
  theme = args.theme;
  if (!theme || theme === true) fail('Une Session a besoin d\'un thème : --theme "Électro".');
  id = `session-${year}-${slugify(theme)}`;
  slug = args.slug || `${slugify(theme)}-${year}`;
  title = `Hoppy Music Session #${edition} — ${theme}`;
  shortTitle = `Session ${theme}`;
} else {
  id = `festival-${year}`;
  slug = args.slug || String(year);
  title = `Hoppy Music Festival ${year}`;
  shortTitle = `${ord(edition)} édition`;
}
if (events.some(e => e.id === id)) fail(`Un événement « ${id} » existe déjà.`);
if (events.some(e => e.slug === slug && e.kind === kind)) fail(`L'adresse « ${slug} » est déjà prise : choisir --slug.`);

// --- Lieu : recopié d'une édition précédente si le nom est connu -----------------------------
let venue;
if (args.venue && args.venue !== true) {
  const known = events.map(e => e.venue).filter(Boolean).find(v => v.name?.toLowerCase() === String(args.venue).toLowerCase());
  if (known) venue = { ...known };
  else {
    if (!args.city || args.city === true) fail(`Lieu « ${args.venue} » inconnu : ajouter --city (et si possible --street, --postal).`);
    venue = { name: args.venue, ...(args.street ? { street: args.street } : {}), ...(args.postal ? { postalCode: args.postal } : {}), city: args.city, country: 'FR' };
  }
} else if (args.city && args.city !== true) {
  venue = { city: args.city, country: 'FR' };
}

// --- Entrée -------------------------------------------------------------------------------
const entry = {
  id,
  slug,
  kind,
  publication: 'draft',
  status: 'scheduled',
  edition,
  title,
  shortTitle,
  ...(theme ? { theme } : {}),
  ...(kind === 'session' ? { anchor: `session-${edition}` } : {}),
};
if (date) {
  entry.startDate = start ? parisIso(date, start) : date;
  if (end) entry.endDate = parisIso(end <= start ? nextDay(date) : date, end);
} else {
  entry.page = false;
  entry.announcedYear = year;
}
if (venue) entry.venue = venue;
entry.ticketing = { state: 'not-announced' };
entry.updatedAt = today();

console.log('\nNouvel événement (brouillon) :\n');
console.log(JSON.stringify(entry, null, 2));
const path = entry.page === false ? '(pas de page)' : `/${kind === 'session' ? 'sessions' : 'festival'}/${slug}/`;
console.log(`\nAdresse de la page : ${path}`);

if (args.dry) { console.log('\n--dry : rien n\'a été écrit.\n'); process.exit(0); }

events.push(entry);
writeJson('events.json', data);
if (!photos[id]) {
  // Clé insérée avant « benevoles » pour garder les événements ensemble.
  const next = {};
  for (const [k, v] of Object.entries(photos)) {
    if (k === 'benevoles') next[id] = [];
    next[k] = v;
  }
  if (!(id in next)) next[id] = [];
  writeJson('photos.json', next);
}
const dir = join(process.cwd(), 'public', 'assets', 'images', 'events', id);
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

console.log(`
✔ Écrit dans data/events.json (publication « draft » : invisible sur le site).
✔ Dossier photos : public/assets/images/events/${id}/

Suite :
  1. Compléter data/events.json (description, cardText, artistes, tarifs, billetterie…).
  2. Photos et affiche : npm run event:photos -- ${id} <dossier> [--poster <fichier>]
  3. Contrôle : npm run event:check -- ${id}
  4. Quand tout est prêt : "publication": "published", puis npm run build && npm test.
`);
