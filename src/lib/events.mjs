// Logique métier des événements Hoppy Music : dates en Europe/Paris, états
// temporels, état de la billetterie, validation des données.
// Fonctions pures : l'horloge est toujours injectée (paramètre `now`), jamais lue ici.

export const TIME_ZONE = 'Europe/Paris';

// Règle documentée (docs/publier-un-evenement.md) : sans heure de fin publiée,
// un événement est considéré comme terminé le lendemain de sa date à 06:00
// (heure de Paris). Cette heure n'est jamais affichée ni publiée en JSON-LD.
export const DEFAULT_END_HOUR_NEXT_DAY = 6;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?([+-]\d{2}:\d{2}|Z)$/;

/** Décalage UTC (en minutes) de Europe/Paris à l'instant `utcMs`. */
export function parisOffsetMinutes(utcMs) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(new Date(utcMs));
  const name = parts.find(p => p.type === 'timeZoneName').value; // "GMT+01:00" ou "GMT"
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

/** Instant UTC d'une heure locale de Paris (gère heures d'été / d'hiver). */
export function parisLocalToUtc(y, mo, d, h = 0, mi = 0) {
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  let utc = naive - parisOffsetMinutes(naive) * 60000;
  utc = naive - parisOffsetMinutes(utc) * 60000;
  return utc;
}

export function hasTime(value) {
  return typeof value === 'string' && DATE_TIME.test(value);
}

/** Convertit une date ISO (date seule = minuit à Paris) en timestamp. */
export function toInstant(value) {
  if (!value) return null;
  let m = DATE_ONLY.exec(value);
  if (m) return parisLocalToUtc(+m[1], +m[2], +m[3]);
  m = DATE_TIME.exec(value);
  if (m) return Date.parse(value);
  throw new Error(`Date invalide : « ${value} » (attendu AAAA-MM-JJ ou AAAA-MM-JJTHH:MM:SS+HH:MM)`);
}

/** Composantes de la date/heure locale à Paris pour un instant donné. */
export function parisParts(utcMs) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(utcMs)).map(p => [p.type, p.value]));
  return { y: +parts.year, mo: +parts.month, d: +parts.day, h: +parts.hour, mi: +parts.minute };
}

export function parisDateString(utcMs) {
  const p = parisParts(utcMs);
  return `${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

export function startInstant(event) {
  return event.startDate ? toInstant(event.startDate) : null;
}

/** Fin effective (publiée ou dérivée de la règle par défaut). */
export function endInstant(event) {
  if (!event.startDate) return null;
  const base = event.endDate || event.startDate;
  if (hasTime(base)) {
    if (event.endDate) return toInstant(event.endDate);
  }
  const p = parisParts(toInstant(base));
  return parisLocalToUtc(p.y, p.mo, p.d + 1, DEFAULT_END_HOUR_NEXT_DAY, 0);
}

/**
 * État temporel : 'unannounced' | 'upcoming' | 'ongoing' | 'past'.
 * Un événement reporté sans nouvelle date, ou sans date, est « non annoncé ».
 */
export function temporalState(event, now) {
  if (!event.startDate || event.status === 'postponed') return 'unannounced';
  const start = startInstant(event);
  const end = endInstant(event);
  if (now < start) return 'upcoming';
  if (now < end) return 'ongoing';
  return 'past';
}

/** L'événement compte-t-il comme un rendez-vous futur actif ? */
export function isActive(event, now) {
  const t = temporalState(event, now);
  return (t === 'upcoming' || t === 'ongoing') && (event.status === 'scheduled' || event.status === 'rescheduled');
}

/**
 * État de l'appel à l'action billetterie :
 * 'open' (lien de réservation affiché), 'sold-out', 'not-announced', 'closed',
 * 'cancelled', 'postponed', 'none' (événement terminé : aucun CTA de réservation).
 */
export function ticketState(event, now) {
  if (event.status === 'cancelled') return 'cancelled';
  if (event.status === 'postponed') return 'postponed';
  const t = temporalState(event, now);
  if (t === 'past') return 'none';
  if (t === 'unannounced') return 'not-announced';
  const state = event.ticketing?.state || 'not-announced';
  if (state === 'open') return event.ticketing?.url ? 'open' : 'not-announced';
  return state; // 'sold-out' | 'closed' | 'not-announced'
}

export function isPublished(event) {
  return event.publication === 'published';
}

export function hasPage(event) {
  return isPublished(event) && event.page !== false && Boolean(event.startDate);
}

export function eventPath(event) {
  return event.kind === 'festival' ? `/festival/${event.slug}/` : `/sessions/${event.slug}/`;
}

/** Événements publiés, triés par date de début (les non datés à la fin). */
export function publishedEvents(events) {
  return events.filter(isPublished).sort((a, b) => {
    const sa = a.startDate ? toInstant(a.startDate) : Infinity;
    const sb = b.startDate ? toInstant(b.startDate) : Infinity;
    return sa - sb || (a.announcedYear || 0) - (b.announcedYear || 0);
  });
}

export function upcomingEvents(events, now) {
  return publishedEvents(events).filter(e => isActive(e, now));
}

export function pastEvents(events, now) {
  return publishedEvents(events).filter(e => temporalState(e, now) === 'past').reverse();
}

export function unannouncedEvents(events, now) {
  return publishedEvents(events).filter(e => temporalState(e, now) === 'unannounced' && e.status !== 'cancelled');
}

/** Date de la dernière modification significative (contenu ou bascule d'état). */
export function lastModified(event, now) {
  const candidates = [event.updatedAt ? toInstant(event.updatedAt) : 0];
  const start = startInstant(event);
  const end = endInstant(event);
  if (start !== null && start <= now) candidates.push(start);
  if (end !== null && end <= now) candidates.push(end);
  return Math.max(...candidates);
}

// ---------------------------------------------------------------------------
// Formatage français (fuseau Europe/Paris)
// ---------------------------------------------------------------------------

const fmtLong = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' });

export function formatTime(utcMs) {
  const p = parisParts(utcMs);
  return `${p.h}h${p.mi ? String(p.mi).padStart(2, '0') : ''}`;
}

export function formatDateLong(event) {
  return fmtLong.format(new Date(startInstant(event)));
}

export function formatDateShort(event) {
  return fmtShort.format(new Date(startInstant(event)));
}

export function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** « 17h → 1h » si les heures sont publiées, sinon chaîne vide. */
export function formatHours(event, arrow = ' → ') {
  if (!hasTime(event.startDate)) return '';
  const start = formatTime(toInstant(event.startDate));
  if (!event.endDate || !hasTime(event.endDate)) return start;
  return `${start}${arrow}${formatTime(toInstant(event.endDate))}`;
}

/** L'événement se termine-t-il le lendemain (soirée après minuit) ? */
export function endsNextDay(event) {
  if (!event.endDate) return false;
  return parisDateString(toInstant(event.endDate)) !== parisDateString(toInstant(event.startDate));
}

export function year(event) {
  return event.startDate ? parisParts(toInstant(event.startDate)).y : event.announcedYear;
}

// ---------------------------------------------------------------------------
// Validation des données
// ---------------------------------------------------------------------------

const KINDS = ['festival', 'session'];
const PUBLICATIONS = ['draft', 'published'];
const STATUSES = ['scheduled', 'cancelled', 'postponed', 'rescheduled'];
const TICKET_STATES = ['not-announced', 'open', 'closed', 'sold-out'];

export function validateEvents(events) {
  const errors = [];
  const ids = new Set();
  const paths = new Set();
  for (const e of events) {
    const where = `événement « ${e.id || '?'} »`;
    if (!e.id) errors.push(`${where} : id manquant`);
    if (ids.has(e.id)) errors.push(`${where} : id en double`);
    ids.add(e.id);
    if (!e.slug || !/^[a-z0-9-]+$/.test(e.slug)) errors.push(`${where} : slug invalide (minuscules, chiffres, tirets)`);
    if (!KINDS.includes(e.kind)) errors.push(`${where} : kind doit valoir ${KINDS.join(' | ')}`);
    if (!PUBLICATIONS.includes(e.publication)) errors.push(`${where} : publication doit valoir ${PUBLICATIONS.join(' | ')}`);
    if (!STATUSES.includes(e.status)) errors.push(`${where} : status doit valoir ${STATUSES.join(' | ')}`);
    if (!e.title) errors.push(`${where} : title manquant`);
    if (e.ticketing && !TICKET_STATES.includes(e.ticketing.state)) errors.push(`${where} : ticketing.state doit valoir ${TICKET_STATES.join(' | ')}`);
    if (e.ticketing?.state === 'open' && !e.ticketing.url) errors.push(`${where} : billetterie ouverte sans URL`);
    if (e.status === 'rescheduled' && !e.previousStartDate) errors.push(`${where} : status rescheduled sans previousStartDate`);
    for (const key of ['startDate', 'endDate', 'previousStartDate']) {
      if (!e[key]) continue;
      let t;
      try { t = toInstant(e[key]); } catch (err) { errors.push(`${where} : ${err.message}`); continue; }
      if (hasTime(e[key])) {
        const m = DATE_TIME.exec(e[key]);
        const off = m[7] === 'Z' ? 0 : (m[7][0] === '-' ? -1 : 1) * (Number(m[7].slice(1, 3)) * 60 + Number(m[7].slice(4, 6)));
        const expected = parisOffsetMinutes(t);
        if (off !== expected) {
          const sign = expected < 0 ? '-' : '+';
          const abs = Math.abs(expected);
          errors.push(`${where} : ${key} « ${e[key]} » n'a pas le décalage de Paris à cette date (attendu ${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')})`);
        }
      }
    }
    if (e.startDate && e.endDate && toInstant(e.endDate) <= toInstant(e.startDate)) errors.push(`${where} : endDate doit être postérieure à startDate`);
    if (e.endDate && hasTime(e.endDate) !== hasTime(e.startDate)) errors.push(`${where} : startDate et endDate doivent être toutes deux avec ou sans heure`);
    if (hasPage(e)) {
      const p = eventPath(e);
      if (paths.has(p)) errors.push(`${where} : URL ${p} en double`);
      paths.add(p);
    }
    for (const o of e.offers || []) {
      if (typeof o.price !== 'number' || o.price < 0) errors.push(`${where} : prix invalide pour l'offre « ${o.label} »`);
      if (o.currency !== 'EUR') errors.push(`${where} : devise attendue EUR pour l'offre « ${o.label} »`);
    }
    errors.push(...validateExtraFields(e, where));
  }
  return errors;
}

const PERFORMER_TYPES = ['MusicGroup', 'Person'];
const PERFORMER_KEYS = ['name', 'style', 'type', 'instagram', 'description', 'slot', 'url'];
const PRACTICAL_KEYS = ['access', 'venueAccess', 'parking', 'transport', 'accessibility', 'agePolicy', 'food', 'rules'];
const VENUE_KEYS = ['name', 'street', 'postalCode', 'city', 'country', 'department', 'note'];
const INSTAGRAM = /^https:\/\/www\.instagram\.com\/[A-Za-z0-9._]+\/$/;
const isText = v => typeof v === 'string' && v.trim() !== '';

/** Champs enrichis (doorTime, performers[], practicalInfo, externalLinks, SEO…). */
function validateExtraFields(e, where) {
  const errors = [];
  for (const key of ['seoTitle', 'seoDescription', 'cardText', 'priceText', 'pastNote', 'partners']) {
    if (key in e && !isText(e[key])) errors.push(`${where} : ${key} doit être un texte non vide (ou absent)`);
  }
  if (e.doorTime) {
    if (!hasTime(e.doorTime)) errors.push(`${where} : doorTime doit être une date-heure (AAAA-MM-JJTHH:MM:SS+HH:MM)`);
    else if (!hasTime(e.startDate)) errors.push(`${where} : doorTime exige une startDate avec heure`);
    else {
      const t = toInstant(e.doorTime);
      const m = DATE_TIME.exec(e.doorTime);
      const off = m[7] === 'Z' ? 0 : (m[7][0] === '-' ? -1 : 1) * (Number(m[7].slice(1, 3)) * 60 + Number(m[7].slice(4, 6)));
      if (off !== parisOffsetMinutes(t)) errors.push(`${where} : doorTime « ${e.doorTime} » n'a pas le décalage de Paris à cette date`);
      if (t > toInstant(e.startDate)) errors.push(`${where} : doorTime doit précéder ou égaler startDate`);
    }
  }
  if ('isAccessibleForFree' in e) {
    if (typeof e.isAccessibleForFree !== 'boolean') errors.push(`${where} : isAccessibleForFree doit être true ou false`);
    // Gratuit pour tous uniquement : une gratuité partielle (moins de 18 ans, avant 18h) ne compte pas.
    if (e.isAccessibleForFree === true && (e.offers || []).some(o => o.price > 0)) errors.push(`${where} : isAccessibleForFree incompatible avec une offre payante`);
  }
  if (e.venue) {
    for (const k of Object.keys(e.venue)) if (!VENUE_KEYS.includes(k)) errors.push(`${where} : champ venue.${k} inconnu`);
    if (!isText(e.venue.city)) errors.push(`${where} : venue.city manquant`);
  }
  if (e.performers !== undefined && !Array.isArray(e.performers)) errors.push(`${where} : performers doit être une liste`);
  const names = new Set();
  for (const p of Array.isArray(e.performers) ? e.performers : []) {
    const who = `${where}, artiste « ${p?.name || '?'} »`;
    if (!isText(p?.name)) { errors.push(`${where} : artiste sans nom`); continue; }
    if (names.has(p.name.toLowerCase())) errors.push(`${who} : en double`);
    names.add(p.name.toLowerCase());
    for (const k of Object.keys(p)) if (!PERFORMER_KEYS.includes(k)) errors.push(`${who} : champ ${k} inconnu (attendus : ${PERFORMER_KEYS.join(', ')})`);
    if (p.type !== undefined && !PERFORMER_TYPES.includes(p.type)) errors.push(`${who} : type doit valoir ${PERFORMER_TYPES.join(' | ')}`);
    if (p.instagram !== undefined && !INSTAGRAM.test(p.instagram)) errors.push(`${who} : instagram doit être une URL https://www.instagram.com/<compte>/`);
    if (p.url !== undefined && !/^https:\/\//.test(p.url)) errors.push(`${who} : url doit commencer par https://`);
    for (const k of ['style', 'description', 'slot']) if (k in p && !isText(p[k])) errors.push(`${who} : ${k} vide`);
  }
  if (e.practicalInfo) {
    for (const [k, v] of Object.entries(e.practicalInfo)) {
      if (!PRACTICAL_KEYS.includes(k)) errors.push(`${where} : champ practicalInfo.${k} inconnu (attendus : ${PRACTICAL_KEYS.join(', ')})`);
      else if (k === 'rules') {
        if (!Array.isArray(v) || !v.length || !v.every(isText)) errors.push(`${where} : practicalInfo.rules doit être une liste de textes non vides`);
      } else if (!isText(v)) errors.push(`${where} : practicalInfo.${k} doit être un texte non vide`);
    }
  }
  if (e.externalLinks !== undefined) {
    if (!Array.isArray(e.externalLinks)) errors.push(`${where} : externalLinks doit être une liste`);
    else for (const l of e.externalLinks) {
      if (!isText(l?.label) || !/^https:\/\//.test(l?.url || '')) errors.push(`${where} : lien externe invalide (label + url https:// requis)`);
    }
  }
  // Fiche OpenAgenda écrite par scripts/event-openagenda.mjs ; false = fiche gérée à la main, jamais envoyée.
  if (e.openagenda !== undefined && e.openagenda !== false) {
    const oa = e.openagenda;
    if (!oa || !Number.isInteger(oa.agenda) || !Number.isInteger(oa.uid) || Object.keys(oa).some(k => !['agenda', 'uid'].includes(k))) {
      errors.push(`${where} : openagenda doit valoir { "agenda": <uid entier>, "uid": <uid entier> }`);
    }
  }
  for (const key of ['onsite']) {
    for (const o of e[key] || []) if (!isText(o?.label) || !isText(o?.value)) errors.push(`${where} : ${key} : label et value requis`);
  }
  for (const img of [...(e.poster ? [e.poster] : []), ...(e.images || [])]) {
    if (!isText(img?.src) || !isText(img?.alt)) errors.push(`${where} : image sans src ou sans alt`);
  }
  return errors;
}

const PHOTO_SUBJECTS = ['scene', 'public', 'ambiance', 'equipe', 'food', 'merch', 'affiche', 'lieu'];

/**
 * Validation du manifeste data/photos.json : { "<id d'événement>" | "benevoles": [photo…] }.
 * `fileExists(src)` est injecté par l'appelant (accès disque hors de ce module).
 */
export function validatePhotos(photos, events, fileExists = () => true) {
  const errors = [];
  const byId = new Map(events.map(e => [e.id, e]));
  for (const [key, list] of Object.entries(photos || {})) {
    if (key.startsWith('$')) continue;
    const event = byId.get(key);
    if (!event && key !== 'benevoles') errors.push(`photos « ${key} » : aucun événement avec cet id`);
    if (!Array.isArray(list)) { errors.push(`photos « ${key} » : liste attendue`); continue; }
    const performers = new Set((event?.performers || []).map(p => p.name.toLowerCase()));
    let heroes = 0;
    for (const p of list) {
      const where = `photo ${p?.src || '?'}`;
      if (!isText(p?.src)) { errors.push(`photos « ${key} » : photo sans src`); continue; }
      if (!isText(p.alt)) errors.push(`${where} : alt manquant`);
      if (!Number.isInteger(p.width) || !Number.isInteger(p.height) || p.width <= 0 || p.height <= 0) errors.push(`${where} : width/height manquants`);
      if (p.subject && !PHOTO_SUBJECTS.includes(p.subject)) errors.push(`${where} : subject « ${p.subject} » inconnu (attendus : ${PHOTO_SUBJECTS.join(', ')})`);
      if (!fileExists(p.src)) errors.push(`${where} : fichier introuvable`);
      if (p.src800 && !fileExists(p.src800)) errors.push(`${where} : variante 800 px introuvable (${p.src800})`);
      if (p.performer && !performers.has(p.performer.toLowerCase())) errors.push(`${where} : artiste « ${p.performer} » absent de la programmation de ${key}`);
      if (p.heroCandidate) {
        heroes++;
        if (p.subject === 'affiche') errors.push(`${where} : une affiche ne peut pas être heroCandidate`);
      }
    }
    if (heroes > 1) errors.push(`photos « ${key} » : plusieurs heroCandidate`);
  }
  return errors;
}
