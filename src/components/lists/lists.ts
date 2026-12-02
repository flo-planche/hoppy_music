// Helpers des pages de liste (agenda, hubs Sessions et Festival). Rien n'est saisi en dur :
// tout vient de data/*.json via getSite().
import { startInstant, hasTime, TIME_ZONE } from '../../lib/events.mjs';
import type { HoppyEvent, Photo } from '../../lib/types';

type Site = ReturnType<typeof import('../../lib/data.mjs').getSite>;

const part = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, ...opts });
const fDay = part({ day: 'numeric' });
const fWeekday = part({ weekday: 'short' });
const fMonth = part({ month: 'short' });
const fMonthLong = part({ month: 'long' });
const fYear = part({ year: 'numeric' });

export interface DateParts { iso: string; day: string; weekday: string; month: string; monthLong: string; year: string; endDay?: string; endMonth?: string }

/** Morceaux de date (Europe/Paris) pour le bloc date : « sam. », « 21 », « nov. », « 2026 ». */
export function dateParts(e: HoppyEvent): DateParts | null {
  const start = startInstant(e);
  if (start == null) return null;
  const d = new Date(start);
  const out: DateParts = {
    iso: e.startDate!.slice(0, 10),
    day: fDay.format(d),
    weekday: fWeekday.format(d),
    month: fMonth.format(d),
    monthLong: fMonthLong.format(d),
    year: fYear.format(d),
  };
  // Plusieurs jours sans heure publiée : « 11 → 12 sept. »
  if (e.endDate && !hasTime(e.endDate) && e.endDate !== e.startDate) {
    const end = new Date(`${e.endDate}T12:00:00Z`);
    out.endDay = fDay.format(end);
    out.endMonth = fMonth.format(end);
  }
  return out;
}

/** Noms des artistes tels que publiés, dans l'ordre de data/events.json. */
export const performerNames = (e: HoppyEvent) => (e.performers || []).map(p => p.name).filter(Boolean);

/** Photo réelle d'un événement autre que son heroCandidate (pour un hero de liste sans doublon). */
export function secondaryPhoto(c: Site, e: HoppyEvent, orientation: 'landscape' | 'portrait' | 'any' = 'landscape'): Photo {
  const hero = c.heroPhoto(e) as Photo;
  const list = (c.galleryPhotos(e) as Photo[]).filter(p => p.src !== hero.src && p.subject !== 'affiche');
  const fits = (p: Photo) => orientation === 'any' || !p.width || !p.height
    || (orientation === 'landscape' ? p.width > p.height : p.height > p.width);
  return list.find(p => fits(p) && (p.subject === 'scene' || p.subject === 'public')) || list.find(fits) || hero;
}

/**
 * Trois photos pour l'en-tête en mosaïque (ListHero layout="mosaic") : une par événement en
 * tournant sur la liste, jamais la photo de héros ni l'affiche, sans doublon. Formats en
 * portrait / libre / portrait pour le décalage de la mosaïque. Légende = nom de l'événement.
 */
export function mosaicPhotos(c: Site, events: HoppyEvent[], n = 3): Array<{ photo: Photo; label: string }> {
  const pool = events.filter(e => e.status !== 'cancelled' && (c.galleryPhotos(e) as Photo[]).length);
  const want: Array<'portrait' | 'any'> = ['portrait', 'any', 'portrait'];
  const used = new Set<string>();
  const out: Array<{ photo: Photo; label: string }> = [];
  for (let i = 0; out.length < n && i < n * Math.max(pool.length, 1) + n && pool.length; i++) {
    const e = pool[i % pool.length];
    const hero = c.heroPhoto(e) as Photo;
    const list = (c.galleryPhotos(e) as Photo[]).filter(p => p.src !== hero.src && p.subject !== 'affiche' && !used.has(p.src));
    const o = want[out.length % want.length];
    const fits = (p: Photo) => o === 'any' || !p.width || !p.height || p.height > p.width;
    const p = list.find(x => fits(x) && (x.subject === 'scene' || x.subject === 'public')) || list.find(fits) || list[0];
    if (!p) continue;
    used.add(p.src);
    out.push({ photo: p, label: c.plainName(e) });
  }
  return out;
}

/**
 * Photos d'en-tête choisies à la main (data/site.json → curation.intros[name]) : paires
 * [clé du manifeste, nom de fichier]. Légende = nom de l'événement. Une paire introuvable (ou
 * d'un événement annulé) est ignorée ; la page reprend alors sa sélection automatique.
 */
export function introPhotos(c: Site, name: string): Array<{ photo: Photo; label: string }> {
  const pairs: Array<[string, string]> = c.site.curation?.intros?.[name] ?? [];
  return pairs.flatMap(([key, file]) => {
    const photo = (c.manifest(key) as Photo[]).find(p => p.src.endsWith('/' + file));
    const e = (c.events as HoppyEvent[]).find(x => x.id === key);
    if (!photo || e?.status === 'cancelled') return [];
    return [{ photo, label: e ? c.plainName(e) : key === 'benevoles' ? 'Les bénévoles' : '' }];
  });
}

/** Première photo de scène ou de public, horizontale et non héros, parmi une liste d'événements. */
export function firstWidePhoto(c: Site, events: HoppyEvent[]): Photo | null {
  for (const e of events) {
    const hero = c.heroPhoto(e) as Photo;
    const p = (c.galleryPhotos(e) as Photo[]).find(x => x.src !== hero.src && (x.subject === 'scene' || x.subject === 'public') && (x.width || 0) > (x.height || 0));
    if (p) return p;
  }
  return null;
}

/** Statut court lisible sans animation (badge). */
export function statusWord(c: Site, e: HoppyEvent): string {
  const fem = e.kind === 'session';
  if (e.status === 'cancelled') return fem ? 'Annulée' : 'Annulé';
  if (e.status === 'postponed') return fem ? 'Reportée' : 'Reporté';
  const s = c.state(e);
  if (s === 'ongoing') return 'En ce moment';
  if (s === 'upcoming') return e.status === 'rescheduled' ? 'Nouvelle date' : 'À venir';
  if (s === 'past') return fem ? 'Passée' : 'Passé';
  return 'Date à venir';
}

/** Nom de série : « Session #4 » ou « Festival, 2ᵉ édition ». */
export const seriesLabel = (e: HoppyEvent) => (e.kind === 'session' ? `Session #${e.edition}` : `Festival, ${e.shortTitle}`);

/**
 * CollectionPage + ItemList d'@id d'événements, sans redéclarer les événements
 * (seo-geo-strategy §3.2). Les @id correspondent à eventLd (`<url>#event`).
 */
export function collectionLd(c: Site, path: string, name: string, description: string, events: HoppyEvent[]) {
  return {
    '@type': 'CollectionPage',
    '@id': c.abs(path) + '#page',
    url: c.abs(path),
    name,
    description,
    inLanguage: 'fr-FR',
    isPartOf: { '@id': c.abs('/#website') },
    about: { '@id': c.brandId },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: events.length,
      itemListElement: events.map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: c.abs(c.path(e)), item: { '@id': c.abs(c.path(e)) + '#event' } })),
    },
  };
}
