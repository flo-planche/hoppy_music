// Importe les photos d'un événement : redimensionne (1600 px et 800 px sur le grand côté, JPEG,
// orientation EXIF appliquée, métadonnées retirées), les range dans
// public/assets/images/events/<id>/ et les ajoute à data/photos.json avec leurs dimensions.
// L'affiche (--poster) est aussi déclinée en vignette 400 px et posée dans events.json.
//
//   npm run event:photos -- session-2027-electro "C:/Users/…/Photos soirée"
//   npm run event:photos -- session-2027-electro "C:/…/Photos" --poster "C:/…/affiche.jpg"
//   npm run event:photos -- session-2027-electro --poster "C:/…/affiche.jpg"
//
// Les textes alternatifs et le sujet restent vides : le build refuse une photo sans alt,
// et `npm run event:check` liste celles à décrire. Ne jamais écrire d'alt générique.
import { readdirSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import sharp from 'sharp';
import { readJson, writeJson, parseArgs, today, fail } from './event-lib.mjs';

const args = parseArgs(process.argv.slice(2));
const [id, src] = args._;
if (!id) fail('Usage : npm run event:photos -- <id-evenement> [dossier-photos] [--poster fichier]');

const data = readJson('events.json');
const event = data.events.find(e => e.id === id);
if (!event) fail(`Aucun événement « ${id} » dans data/events.json (npm run event:new d'abord).`);
const manifest = readJson('photos.json');
const list = manifest[id] || (manifest[id] = []);

const outDir = join(process.cwd(), 'public', 'assets', 'images', 'events', id);
mkdirSync(outDir, { recursive: true });
const url = name => `/assets/images/events/${id}/${name}`;
const IMG = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.tif', '.tiff']);

async function save(input, name, long) {
  const out = join(outDir, name);
  const info = await sharp(input).rotate()
    .resize({ width: long, height: long, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(out);
  return { width: info.width, height: info.height };
}

let added = 0;
if (src) {
  if (!existsSync(src) || !statSync(src).isDirectory()) fail(`Dossier introuvable : ${src}`);
  const files = readdirSync(src).filter(f => IMG.has(extname(f).toLowerCase())).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  if (!files.length) fail(`Aucune image dans ${src}`);
  // Numérotation à la suite des photos déjà présentes.
  let n = Math.max(0, ...list.map(p => Number(/photo-(\d+)\.jpg$/.exec(p.src)?.[1] || 0)));
  for (const f of files) {
    n++;
    const nn = String(n).padStart(2, '0');
    const full = await save(join(src, f), `photo-${nn}.jpg`, 1600);
    const half = await save(join(src, f), `photo-${nn}-800.jpg`, 800);
    list.push({
      src: url(`photo-${nn}.jpg`),
      src800: half.width < full.width ? url(`photo-${nn}-800.jpg`) : null,
      width: full.width,
      height: full.height,
      alt: '',
      subject: '',
      heroCandidate: false,
      source: basename(f),
    });
    added++;
    console.log(`  photo-${nn}.jpg  ${full.width}×${full.height}  ← ${f}`);
  }
}

if (args.poster && args.poster !== true) {
  if (!existsSync(args.poster)) fail(`Affiche introuvable : ${args.poster}`);
  const full = await save(args.poster, 'affiche.jpg', 1600);
  await save(args.poster, 'affiche-400.jpg', 400);
  const entry = list.find(p => p.subject === 'affiche');
  const item = { src: url('affiche.jpg'), src800: null, width: full.width, height: full.height, alt: entry?.alt || '', subject: 'affiche', heroCandidate: false };
  if (entry) Object.assign(entry, item); else list.unshift(item);
  event.poster = { src: url('affiche.jpg'), alt: event.poster?.alt || '' };
  console.log(`  affiche.jpg  ${full.width}×${full.height} (+ vignette affiche-400.jpg)`);
}

if (!added && !args.poster) fail('Rien à importer : donner un dossier de photos et/ou --poster.');

event.updatedAt = today();
writeJson('photos.json', manifest);
writeJson('events.json', data);

console.log(`
✔ ${added} photo(s) ajoutée(s) à data/photos.json sous « ${id} ».

À faire dans data/photos.json pour chaque nouvelle photo :
  - "alt" : ce qu'on voit, en une phrase (obligatoire, le build refuse sinon) ;
  - "subject" : scene, public, ambiance, equipe, food, merch, lieu ;
  - "performer" : nom de l'artiste s'il est sur la photo (tel qu'écrit dans la programmation) ;
  - "heroCandidate": true sur UNE photo horizontale, lisible sur fond sombre (hero, cartes, partage) ;
  - supprimer le champ "source" (nom du fichier d'origine, aide au tri).
${args.poster ? '  - et "poster.alt" dans data/events.json (affiche : titre, date, lieu lisibles dessus).\n' : ''}
Puis : npm run event:check -- ${id}
`);
