// Vue d'une page d'événement : état d'affichage, date du hero, groupes de photos.
// Calculs purs à partir de getSite() et data/ ; rien n'est saisi ici.
import { TIME_ZONE, hasTime, startInstant, toInstant, formatHours } from '../../lib/events.mjs';
import type { HoppyEvent, Photo } from '../../lib/types';

export type ViewState = 'upcoming' | 'ongoing' | 'past' | 'sold-out' | 'cancelled' | 'postponed' | 'unannounced';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Site = any;

export function viewState(c: Site, e: HoppyEvent): ViewState {
  if (e.status === 'cancelled') return 'cancelled';
  if (e.status === 'postponed') return 'postponed';
  const t = c.state(e);
  if (t === 'past') return 'past';
  if (c.ticket(e) === 'sold-out') return 'sold-out';
  return t;
}

/** Ancre stable d'un artiste (« Tony Bird & Friends » → « tony-bird-friends »). */
export function slugify(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const fmt = (opts: Intl.DateTimeFormatOptions, t: number) => new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, ...opts }).format(new Date(t));

/** Date du hero : jour en grand, mois, année, jour de la semaine, heures. */
export function heroDate(e: HoppyEvent) {
  if (!e.startDate) return null;
  const start = startInstant(e) as number;
  const multi = e.endDate && !hasTime(e.endDate) && e.endDate !== e.startDate;
  const end = multi ? (toInstant(e.endDate) as number) : null;
  const day = fmt({ day: 'numeric' }, start) + (end ? `-${fmt({ day: 'numeric' }, end)}` : '');
  const month = fmt({ month: 'long' }, end ?? start);
  return {
    iso: e.startDate.slice(0, 10),
    day,
    month,
    year: fmt({ year: 'numeric' }, start),
    weekday: end ? `${fmt({ weekday: 'long' }, start)} et ${fmt({ weekday: 'long' }, end)}` : fmt({ weekday: 'long' }, start),
    hours: formatHours(e),
  };
}

export type Performer = NonNullable<HoppyEvent['performers']>[number];
export interface PhotoGroup { id: string; name: string | null; performer?: Performer; photos: Photo[] }

const SUBJECT_ORDER = ['scene', 'public', 'equipe', 'ambiance', 'food', 'merch', 'lieu'];
const bySubject = (a: Photo, b: Photo) => SUBJECT_ORDER.indexOf(a.subject || 'ambiance') - SUBJECT_ORDER.indexOf(b.subject || 'ambiance');

/**
 * Photos groupées par artiste (ordre de la programmation), puis « Autour de la scène ».
 * Sans photo attribuée à un artiste : un seul groupe sans titre (scène, public, équipe, ambiance).
 */
export function photoGroups(e: HoppyEvent, photos: Photo[]): PhotoGroup[] {
  const key = (s?: string) => (s || '').toLowerCase();
  const performers = e.performers || [];
  if (!photos.some(p => p.performer)) return photos.length ? [{ id: 'photos-edition', name: null, photos: [...photos].sort(bySubject) }] : [];
  const groups: PhotoGroup[] = [];
  for (const p of performers) {
    const list = photos.filter(ph => key(ph.performer) === key(p.name));
    if (list.length) groups.push({ id: `photos-${slugify(p.name)}`, name: p.name, performer: p, photos: list });
  }
  const rest = photos.filter(ph => !ph.performer || !performers.some(p => key(p.name) === key(ph.performer))).sort(bySubject);
  if (rest.length) groups.push({ id: 'photos-autour', name: 'Autour de la scène', photos: rest });
  return groups;
}

/** Autres pages d'événement où le même artiste a joué (lien croisé Festival ↔ Sessions). */
export function otherAppearances(c: Site, e: HoppyEvent, name: string): HoppyEvent[] {
  const key = name.toLowerCase();
  return (c.lists.withPage() as HoppyEvent[]).filter(o => o.id !== e.id && (o.performers || []).some(p => p.name.toLowerCase() === key));
}
