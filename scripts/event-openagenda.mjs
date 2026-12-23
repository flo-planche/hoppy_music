// Envoie un événement de data/events.json sur OpenAgenda (API v2).
//
//   node scripts/event-openagenda.mjs <id>                 affiche les données qui seraient envoyées (par défaut)
//   node scripts/event-openagenda.mjs <id> --send          envoie (exige les variables d'environnement ci-dessous)
//   node scripts/event-openagenda.mjs <id> --send --agenda 12345678
//
// Variables d'environnement (jamais dans le dépôt) :
//   OPENAGENDA_SECRET_KEY  clé secrète oa_sk_… (openagenda.com/settings/apiKey)
//   OPENAGENDA_AGENDA_UID  uid de l'agenda cible (sinon --agenda)
//
// Le lieu et l'événement sont créés ou mis à jour par identifiant externe (clé « hoppymusic ») :
// relancer la commande après une modification met à jour la fiche au lieu d'en créer une seconde.
// L'uid OpenAgenda obtenu est noté dans events.json : "openagenda": { "agenda": …, "uid": … }.
// Doc API : https://developers.openagenda.com/evenements/creation
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import { readJson, writeJson, parseArgs, slugify, fail } from './event-lib.mjs';
import { eventPath, hasTime } from '../src/lib/events.mjs';
import { lcfirst } from '../src/lib/text.mjs';

const API = 'https://api.openagenda.com/v2';
const EXT_KEY = 'hoppymusic';

// Limites de l'API v2 (developers.openagenda.com/evenements/structure).
const MAX = { title: 140, description: 200, longDescription: 10000, conditions: 255, keywords: 255, imageCredits: 255, locationName: 100 };

// État OpenAgenda (`status`) : 1 programmé, 2 reprogrammé, 4 reporté, 5 complet, 6 annulé.
const STATUS = { scheduled: 1, rescheduled: 2, postponed: 4, cancelled: 6 };

/** Pas de tiret long ni demi-cadratin dans les textes envoyés : « 20h–22h » → « 20h-22h », « #4 — Jazz » → « #4 : Jazz ». */
export function noDash(s, sep = ', ') {
  return String(s)
    .replace(/(\S)[–—](\S)/g, '$1-$2')
    .replace(/\s*[—–]\s*/g, sep)
    .replace(/\s+/g, ' ')
    .trim();
}

/** Coupe à la dernière fin de mot avant `max` caractères. */
function cut(s, max) {
  if (s.length <= max) return s;
  const head = s.slice(0, max - 1);
  return head.slice(0, Math.max(head.lastIndexOf(' '), max / 2)).replace(/[\s,;:.]+$/, '') + '…';
}

function firstSentence(s) {
  const m = /^.+?[.!?](\s|$)/.exec(s);
  return m ? m[0].trim() : s;
}

const absolute = (site, src) => (/^https?:\/\//.test(src) ? src : site.baseUrl + src);

/** Lieu au format OpenAgenda + sa clé externe stable. */
export function toLocation(event) {
  const v = event.venue;
  if (!v?.city) return null;
  const name = cut(noDash(v.name || [v.street, v.city].filter(Boolean).join(', ')), MAX.locationName);
  const address = [v.street, [v.postalCode, v.city].filter(Boolean).join(' '), 'France'].filter(Boolean).join(', ');
  return {
    extId: slugify(`${v.name || v.street || ''} ${v.city}`),
    data: { name, address, countryCode: v.country || 'FR', ...(v.postalCode ? { postalCode: v.postalCode } : {}), timezone: 'Europe/Paris' },
  };
}

/**
 * Photo de l'événement, comme la page du site : photo de hero (data/photos.json), sinon 1re photo,
 * sinon l'image choisie dans events.json (images), sinon l'affiche, sinon l'image par défaut.
 */
function pickImage(event, photos, site) {
  const list = (photos[event.id] || []).filter(p => p.subject !== 'affiche');
  const img = list.find(p => p.heroCandidate) || list[0] || event.images?.[0] || event.poster || site.defaultImage;
  return img ? { url: absolute(site, img.src), credit: img.credit } : null;
}

function longDescription(event, site, url) {
  const parts = [];
  if (event.description) parts.push(noDash(event.description));
  const artists = (event.performers || []).map(p => {
    const extra = [p.style, p.slot].filter(Boolean).map(x => lcfirst(noDash(x))).join(', ');
    return `- ${noDash(p.name)}${extra ? ` (${extra})` : ''}`;
  });
  if (artists.length) parts.push(`**Programmation**\n\n${artists.join('\n')}`);
  const infos = [];
  if (event.priceText) infos.push(`- Tarifs : ${noDash(event.priceText)}`);
  for (const o of event.onsite || []) infos.push(`- ${noDash(o.label)} : ${noDash(o.value)}`);
  const pi = event.practicalInfo || {};
  for (const [k, label] of [['access', 'Accès'], ['venueAccess', 'Accès au lieu'], ['parking', 'Stationnement'], ['transport', 'Transports'], ['accessibility', 'Accessibilité'], ['food', 'Restauration']]) {
    if (pi[k]) infos.push(`- ${label} : ${noDash(pi[k])}`);
  }
  if (event.venue?.note) infos.push(`- Lieu : ${noDash(event.venue.note)}`);
  if (infos.length) parts.push(`**Infos pratiques**\n\n${infos.join('\n')}`);
  if (event.partners) parts.push(noDash(event.partners));
  parts.push(`Organisé par l'association ${site.organization.name} (${site.organization.city}). Toutes les infos : ${url}`);
  return parts.join('\n\n');
}

/** Données d'événement au format de l'API v2 (champs multilingues en `fr`). */
export function toOpenAgenda(event, { site, photos = {}, locationUid = null }) {
  if (!event.startDate || !hasTime(event.startDate)) throw new Error(`${event.id} : startDate avec heure requise (OpenAgenda demande des horaires)`);
  if (!event.endDate) throw new Error(`${event.id} : endDate requise`);
  if (Date.parse(event.endDate) - Date.parse(event.startDate) > 24 * 3600e3) throw new Error(`${event.id} : une plage OpenAgenda ne peut dépasser 24 h, découper les horaires`);

  const url = site.baseUrl + eventPath(event);
  const short = event.cardText || firstSentence(event.description || event.title);
  const keywords = [...new Set(['Hoppy Music', 'concert', ...(event.genres || []), event.venue?.city, "Val-d'Oise"].filter(Boolean).map(k => noDash(k)))];
  while (keywords.join(',').length > MAX.keywords) keywords.pop();

  const data = {
    title: { fr: cut(noDash(event.title, ' : '), MAX.title) },
    description: { fr: cut(noDash(short), MAX.description) },
    longDescription: { fr: cut(longDescription(event, site, url), MAX.longDescription) },
    keywords: { fr: keywords },
    timings: [{ begin: event.startDate, end: event.endDate }],
    attendanceMode: 1,
    locationUid,
    canonicalUrl: url,
    status: event.ticketing?.state === 'sold-out' && event.status === 'scheduled' ? 5 : (STATUS[event.status] ?? 1),
  };
  if (event.priceText) data.conditions = { fr: cut(noDash(event.priceText), MAX.conditions) };
  const image = pickImage(event, photos, site);
  if (image) {
    data.image = { url: image.url };
    if (image.credit) data.imageCredits = cut(noDash(image.credit), MAX.imageCredits);
  }
  // Lien de réservation seulement quand la vente est ouverte ; sinon la page du site.
  data.registration = [event.ticketing?.state === 'open' && event.ticketing.url ? event.ticketing.url : url];
  return data;
}

// ---------------------------------------------------------------------------
// Envoi
// ---------------------------------------------------------------------------

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { 'access-token': token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (res.status === 429) fail(`OpenAgenda : trop d'écritures (HTTP 429), réessayer dans ${res.headers.get('retry-after') || '?'} s.`);
  if (!res.ok) fail(`OpenAgenda ${method} ${path} → HTTP ${res.status} : ${text.slice(0, 800)}`);
  return text ? JSON.parse(text) : {};
}

async function accessToken(secret) {
  const r = await call('POST', '/requestAccessToken', null, { 'grant-type': 'authorization_code', code: secret });
  if (!r.access_token) fail('OpenAgenda : pas de token d\'accès dans la réponse.');
  return r.access_token;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const id = args._[0];
  if (!id) fail('Usage : node scripts/event-openagenda.mjs <id> [--send] [--agenda <uid>]');

  const db = readJson('events.json');
  const { events } = db;
  const event = events.find(e => e.id === id);
  if (!event) fail(`Événement « ${id} » introuvable dans data/events.json`);
  if (event.publication !== 'published') fail(`${id} est en brouillon : publier l'événement sur le site d'abord.`);
  if (event.openagenda === false) fail(`${id} : fiche OpenAgenda gérée à la main ("openagenda": false), rien n'est envoyé.`);
  const site = readJson('site.json');
  const photos = readJson('photos.json');

  const location = toLocation(event);
  if (!location) fail(`${id} : lieu inconnu (venue.city manquant), OpenAgenda exige un lieu.`);
  let data;
  try { data = toOpenAgenda(event, { site, photos, locationUid: '<uid du lieu>' }); } catch (e) { fail(e.message); }

  if (Date.parse(event.endDate) < Date.now()) console.log(`Attention : ${id} est terminé. OpenAgenda l'acceptera, mais il ne sert plus qu'en archive.
`);

  // Clé et agenda : variables d'environnement, ou fichier .env.local à la racine (exclu de Git).
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const secret = process.env.OPENAGENDA_SECRET_KEY;
  const agenda = String(args.agenda || process.env.OPENAGENDA_AGENDA_UID || '');
  const send = args.send && !args.dry;
  const known = event.openagenda?.agenda && String(event.openagenda.agenda) === agenda ? event.openagenda.uid : null;
  const a = agenda || '<agenda>';
  const eventRoute = known ? `POST ${API}/agendas/${a}/events/${known}` : `PUT  ${API}/agendas/${a}/events/ext/${EXT_KEY}/${event.id}`;

  if (!send) {
    console.log(`Simulation (rien n'est envoyé). Ajouter --send avec OPENAGENDA_SECRET_KEY et OPENAGENDA_AGENDA_UID pour publier.\n`);
    console.log(`1. Lieu : PUT  ${API}/agendas/${a}/locations/ext/${EXT_KEY}/${location.extId}`);
    console.log(JSON.stringify(location.data, null, 2));
    console.log(`\n2. Événement : ${eventRoute}`);
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  if (!secret) fail('OPENAGENDA_SECRET_KEY manquante (clé secrète oa_sk_…).');
  if (!/^\d+$/.test(agenda)) fail('Agenda cible manquant : OPENAGENDA_AGENDA_UID ou --agenda <uid>.');

  const token = await accessToken(secret);
  const loc = await call('PUT', `/agendas/${agenda}/locations/ext/${EXT_KEY}/${encodeURIComponent(location.extId)}`, token, location.data);
  const locationUid = loc.location?.uid;
  if (!locationUid) fail('OpenAgenda : lieu créé sans uid dans la réponse.');
  data.locationUid = locationUid;

  const path = known ? `/agendas/${agenda}/events/${known}` : `/agendas/${agenda}/events/ext/${EXT_KEY}/${encodeURIComponent(event.id)}`;
  const r = await call(known ? 'POST' : 'PUT', path, token, data);
  // La réponse d'un PUT par clé externe ne contient pas toujours l'événement : relecture si besoin.
  const uid = r.event?.uid ?? r.uid ?? (await call('GET', path, token)).event?.uid;
  if (!uid) fail('OpenAgenda : événement enregistré sans uid dans la réponse.');

  if (event.openagenda?.uid !== uid || String(event.openagenda?.agenda) !== agenda) {
    event.openagenda = { agenda: Number(agenda), uid };
    writeJson('events.json', db);
  }
  const saved = r.event ?? (await call('GET', `/agendas/${agenda}/events/${uid}`, token)).event;
  const state = { 2: 'publié', 1: 'prêt à publier', 0: 'à modérer', '-1': 'refusé' }[saved?.state] ?? `état ${saved?.state}`;
  console.log(`OpenAgenda : ${event.title} → uid ${uid} (lieu ${locationUid}), ${state}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
