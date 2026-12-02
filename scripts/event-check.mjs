// Contrôle de complétude des événements : ce que le build bloque (erreurs) et ce qu'il laisse
// passer mais qu'il ne faut pas oublier (à faire), selon l'état de l'événement (brouillon,
// à venir, passé). Vérifie aussi les photos choisies à la main (data/site.json, curation).
//
//   npm run event:check                 tous les événements
//   npm run event:check -- <id>         un seul
//
// Code de sortie 1 s'il reste une erreur bloquante.
import { loadData, validateData, readNow } from '../src/lib/data.mjs';
import { temporalState, hasPage, eventPath, hasTime } from '../src/lib/events.mjs';
import { parseArgs } from './event-lib.mjs';

const args = parseArgs(process.argv.slice(2));
const only = args._[0];
const { site, events, photos } = loadData();
const now = readNow();

const blocking = validateData({ events, photos });
const isText = v => typeof v === 'string' && v.trim() !== '';
let errorCount = 0;
let todoCount = 0;

// Formules qui ne vont pas sur une archive (règle : pas de promesse de date non annoncée).
const FUTURE = /\b(aura lieu|aura|sera|venez|réservez|rendez-vous en \d{4}|on vous attend|à très vite|prochaine édition)\b/i;

function report(e) {
  const errors = blocking.filter(m => m.includes(`« ${e.id} »`) || (photos[e.id] || []).some(p => m.includes(p.src)));
  const todo = [];
  const draft = e.publication !== 'published';
  const announcedOnly = e.page === false;
  const state = e.startDate ? temporalState(e, now) : 'unscheduled';
  const past = state === 'past';
  const upcoming = state === 'upcoming' || state === 'ongoing';
  const list = (photos[e.id] || []).filter(p => p.subject !== 'affiche');

  if (draft) todo.push('publication « draft » : passer à « published » quand tout est validé');
  if (!announcedOnly) {
    for (const k of ['description', 'cardText']) if (!isText(e[k])) todo.push(`${k} manquant`);
    if (!e.startDate) todo.push('startDate manquante');
    else if (!hasTime(e.startDate)) todo.push('startDate sans heure (ajouter l\'heure si elle est connue)');
    if (e.startDate && hasTime(e.startDate) && !e.endDate) todo.push('endDate manquante (heure de fin)');
    if (!e.venue) todo.push('venue manquant (lieu)');
    else {
      if (!isText(e.venue.name)) todo.push('venue.name manquant');
      if (!isText(e.venue.street)) todo.push('venue.street manquant (adresse : itinéraire et rubrique « Les lieux »)');
    }
    if (!e.performers?.length) todo.push('performers vide (programmation)');
    else if (!e.performers.some(p => p.style)) todo.push('aucun style d\'artiste (performers[].style)');
    if (!e.genres?.length) todo.push('genres manquants');
    if (!isText(e.priceText)) todo.push('priceText manquant (tarif affiché)');
    if (e.poster && !isText(e.poster.alt)) errors.push('poster.alt vide (data/events.json)');
  }
  if (upcoming) {
    if (e.ticketing?.state === 'not-announced') todo.push('billetterie « not-announced » : passer à « open » + url dès qu\'elle ouvre');
    if (!e.offers?.length && e.ticketing?.state === 'open') todo.push('offers manquantes (tarifs chiffrés pour Google)');
    if (!e.practicalInfo?.access) todo.push('practicalInfo.access manquant (conditions d\'entrée)');
    if (!e.poster) todo.push('affiche manquante (npm run event:photos -- ' + e.id + ' --poster <fichier>)');
  }
  if (past) {
    if (!list.length) todo.push('aucune photo de la soirée (npm run event:photos)');
    for (const k of ['description', 'cardText', 'pastNote']) {
      if (isText(e[k]) && FUTURE.test(e[k])) todo.push(`${k} parle au futur ou promet une date : « ${e[k].match(FUTURE)[0]} » (réécrire au passé)`);
    }
    if (e.ticketing?.state === 'open') todo.push('billetterie encore « open » : passer à « closed »');
  }
  if (!announcedOnly && list.length) {
    const noSubject = list.filter(p => !isText(p.subject)).length;
    const withSource = list.filter(p => 'source' in p).length;
    if (noSubject) todo.push(`${noSubject} photo(s) sans subject`);
    if (withSource) todo.push(`${withSource} photo(s) avec le champ « source » à retirer`);
    if (!list.some(p => p.heroCandidate)) todo.push('aucune photo heroCandidate (hero, cartes et partage prennent une photo au hasard)');
    if (e.performers?.length && !list.some(p => p.performer)) todo.push('aucune photo attribuée à un artiste (performer) : la galerie ne sera pas groupée par artiste');
  }

  const uniqueErrors = [...new Set(errors)];
  errorCount += uniqueErrors.length;
  todoCount += todo.length;
  const label = draft ? 'brouillon' : announcedOnly ? 'annoncé sans date' : { past: 'passé', upcoming: 'à venir', ongoing: 'en cours' }[state] || state;
  const where = hasPage(e) ? eventPath(e) : '(pas de page)';
  const mark = uniqueErrors.length ? '✖' : todo.length ? '•' : '✔';
  console.log(`\n${mark} ${e.id}  [${label}]  ${where}`);
  for (const m of uniqueErrors) console.log(`    ✖ ${m.replace(/^événement « [^»]+ » : /, '')}`);
  for (const m of todo) console.log(`    – ${m}`);
}

const targets = only ? events.filter(e => e.id === only) : events;
if (only && !targets.length) { console.error(`Aucun événement « ${only} ».`); process.exit(1); }
console.log(`Contrôle des événements (horloge : ${new Date(now).toISOString()})`);
targets.forEach(report);

// --- Photos choisies à la main (accueil, pied de page) ----------------------------------------
const cur = site.curation || {};
const find = (key, f) => (photos[key] || []).find(p => p.src.endsWith('/' + f));
const curErrors = [];
const slideKey = s => (Array.isArray(s) ? s[0] : s);
for (const s of cur.homeSlides || []) {
  if (Array.isArray(s)) { if (!find(s[0], s[1])) curErrors.push(`curation.homeSlides : photo « ${s[1]} » introuvable sous « ${s[0]} »`); }
  else if (!(photos[s] || []).length) curErrors.push(`curation.homeSlides : « ${s} » n'a pas de photo`);
}
const introLists = Object.entries(cur.intros || {}).filter(([n]) => !n.startsWith('$')).map(([n, pairs]) => [`intros.${n}`, pairs]);
for (const [name, pairs] of [['homeFaces', cur.homeFaces || []], ['footerStrip', cur.footerStrip || []], ...introLists]) {
  for (const [key, f] of pairs) if (!find(key, f)) curErrors.push(`curation.${name} : photo « ${f} » introuvable sous « ${key} »`);
}
// Une même photo ne revient pas d'une intro à l'autre, ni dans le diaporama ou le pied de page.
const seenIntro = new Map();
for (const [name, pairs] of [['homeSlides', (cur.homeSlides || []).filter(Array.isArray)], ['footerStrip', cur.footerStrip || []], ...introLists]) {
  for (const [key, f] of pairs) {
    const id = `${key}/${f}`;
    if (seenIntro.has(id) && seenIntro.get(id) !== name) curErrors.push(`curation.${name} : « ${id} » déjà utilisée dans curation.${seenIntro.get(id)}`);
    else seenIntro.set(id, name);
  }
}
const lastPast = events.filter(e => e.publication === 'published' && e.startDate && temporalState(e, now) === 'past' && e.status !== 'cancelled' && (photos[e.id] || []).some(p => p.subject !== 'affiche'))
  .sort((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate))[0];
const curTodo = [];
if (lastPast) {
  const inSlides = (cur.homeSlides || []).some(s => slideKey(s) === lastPast.id);
  const inStrip = (cur.footerStrip || []).some(([k]) => k === lastPast.id);
  if (!inSlides) curTodo.push(`la dernière soirée (${lastPast.id}) n'est pas dans le diaporama de l'accueil (curation.homeSlides)`);
  if (!inStrip) curTodo.push(`la dernière soirée (${lastPast.id}) n'a pas de photo dans la bande du pied de page (curation.footerStrip)`);
}
console.log(`\n${curErrors.length ? '✖' : curTodo.length ? '•' : '✔'} Photos choisies à la main (data/site.json → curation)`);
for (const m of curErrors) console.log(`    ✖ ${m}`);
for (const m of curTodo) console.log(`    – ${m} (facultatif)`);
errorCount += curErrors.length;

// Erreurs du build qui ne concernent aucun événement ciblé.
const other = only ? [] : blocking.filter(m => !events.some(e => m.includes(`« ${e.id} »`) || (photos[e.id] || []).some(p => m.includes(p.src))));
for (const m of other) { console.log(`    ✖ ${m}`); errorCount++; }

console.log(`\n${errorCount} erreur(s) bloquante(s), ${todoCount} point(s) à compléter.`);
console.log('Rappel : npm run build && npm test avant de publier. Pages mises à jour automatiquement :');
console.log('accueil, agenda, /sessions/ ou /festival/, page de l\'événement, infos pratiques (lieux, FAQ),');
console.log('qui sommes-nous (frise), sitemap.xml, llms.txt, JSON-LD.\n');
process.exit(errorCount ? 1 : 0);
