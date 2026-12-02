// Données de l'accueil, toutes dérivées de data/*.json via getSite() : rien n'est écrit en dur
// sauf le choix éditorial des photos (clés du manifeste + nom de fichier).
import { getSite } from '../../lib/data.mjs';
import { hasPage } from '../../lib/events.mjs';
import type { HoppyEvent, Photo } from '../../lib/types';

/** Calculé à chaque rendu (en dev, data/*.json peut changer entre deux requêtes). */
export function homeData() {
  const c = getSite();

  const monthFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', month: 'long', year: 'numeric' });
  /** « novembre 2026 » */
  const monthYear = (e: HoppyEvent) => (e.startDate ? monthFmt.format(new Date(e.startDate)) : String(e.announcedYear ?? ''));

  const byId = (id: string): HoppyEvent | undefined => c.events.find((e: HoppyEvent) => e.id === id);

  /** Photo du manifeste par clé (id d'événement ou « benevoles ») et nom de fichier. */
  function pick(key: string, file: string): Photo | null {
    return c.manifest(key).find((p: Photo) => p.src.endsWith('/' + file)) || null;
  }

  /** Libellé court d'un événement : « Session #4 Jazz », « Festival 2026 ». */
  const shortName = (e: HoppyEvent) => (e.kind === 'session' ? `Session #${e.edition} ${c.theme(e)}` : `Festival ${c.year(e)}`);

  /** D'où vient une photo du manifeste (légende courte). */
  function origin(key: string): string {
    const e = byId(key);
    if (!e) return key === 'benevoles' ? 'Les bénévoles' : '';
    return `${shortName(e)}, ${e.venue?.city ?? ''}, ${monthYear(e)}`;
  }

  // --- Hero : séquence de photos (une scène, des bénévoles, un concert, le public) ----------
  // Liste choisie à la main dans data/site.json (curation.homeSlides) : [clé, fichier], ou une
  // clé seule pour la photo de héros de l'événement.
  const HERO: Array<string | [string, string]> = c.site.curation?.homeSlides ?? [];
  const heroSlides = HERO.flatMap(entry => {
    const [key, file] = Array.isArray(entry) ? entry : [entry, undefined];
    const list = c.manifest(key).filter((p: Photo) => p.subject !== 'affiche');
    const photo: Photo | undefined | null = file ? pick(key, file) : list.find((p: Photo) => p.heroCandidate) || list[0];
    return photo ? [{ photo, caption: origin(key) }] : [];
  });

  // --- Prochain rendez-vous -----------------------------------------------------------
  const next: HoppyEvent | undefined = c.lists.upcoming()[0];
  const announced: HoppyEvent | undefined = c.lists.announced()[0];
  const lastPast: HoppyEvent | undefined = c.lists.past().find((e: HoppyEvent) => e.status !== 'cancelled');
  /** Événement dont la photo porte la transition partagée dans « À la une » (un seul par page). */
  const featuredSlug: string | undefined = (next || lastPast)?.slug;
  /** Nom de transition d'une carte : aucun si l'événement est déjà « à la une ». */
  const vtName = (e: HoppyEvent) => (hasPage(e) && e.slug !== featuredSlug ? `event-${e.slug}` : undefined);

  // --- Formats ------------------------------------------------------------------------
  const sessions: HoppyEvent[] = [...c.lists.sessions()].reverse();
  const festivals: HoppyEvent[] = [...c.lists.festivals()].reverse();
  const pastFestivals = festivals.filter(e => c.state(e) === 'past' && e.status !== 'cancelled');
  const announcedFestival = c.lists.announced().find((e: HoppyEvent) => e.kind === 'festival');
  const hasActiveSession = sessions.some(e => c.active(e));
  const dated = c.lists.published().filter((e: HoppyEvent) => e.startDate);
  const firstYear: number | undefined = dated.length ? c.year(dated[0]) : undefined;

  // --- Bandeau des artistes passés : nom de scène, lien vers son Instagram s'il est connu ---
  // (un @compte sans nom n'est pas affiché ; le compte peut venir d'une autre édition).
  const artists = (() => {
    const seen = new Map<string, { name: string; instagram: string | null }>();
    const out: Array<{ name: string; instagram: string | null }> = [];
    for (const e of c.lists.past() as HoppyEvent[]) {
      if (e.status === 'cancelled') continue;
      for (const p of e.performers || []) {
        const key = p.name.trim().toLowerCase();
        if (p.name.startsWith('@')) continue;
        const known = seen.get(key);
        if (known) { known.instagram ||= p.instagram || null; continue; }
        const a = { name: p.name, instagram: p.instagram || null };
        seen.set(key, a);
        out.push(a);
      }
    }
    return out;
  })();

  // --- Mur de visages : public, artistes, bénévoles ------------------------------------
  // Liste choisie à la main dans data/site.json (curation.homeFaces).
  const FACES: Array<[string, string]> = c.site.curation?.homeFaces ?? [];
  const faces = FACES.flatMap(([key, file]) => {
    const photo = pick(key, file);
    return photo ? [{ photo, from: origin(key) }] : [];
  });

  // --- Frise : l'association, puis chaque édition, par année ---------------------------
  const timeline = (() => {
    const years = new Map<number, Array<{ label: string; href: string | null; note: string }>>();
    const add = (y: number, item: { label: string; href: string | null; note: string }) => {
      if (!years.has(y)) years.set(y, []);
      years.get(y)!.push(item);
    };
    add(c.site.organization.foundingYear, { label: `Naissance de l'association ${c.site.organization.name}`, href: null, note: c.site.organization.city });
    for (const e of c.lists.published() as HoppyEvent[]) {
      const y = c.year(e);
      if (!y) continue;
      const state = c.state(e);
      const note = e.status === 'cancelled' ? (e.kind === 'session' ? 'annulée' : 'annulé')
        : state === 'unannounced' ? 'date à venir'
        : `${e.venue?.city ?? ''}, ${monthYear(e).split(' ')[0]}`;
      add(y, { label: e.kind === 'session' ? `Session #${e.edition} ${c.theme(e)}` : 'Hoppy Music Festival', href: hasPage(e) ? c.path(e) : null, note });
    }
    return [...years.entries()].sort((a, b) => a[0] - b[0]);
  })();

  return {
    c, monthYear, pick, shortName, origin, heroSlides, next, announced, lastPast, featuredSlug, vtName,
    sessions, festivals, pastFestivals, announcedFestival, hasActiveSession, firstYear, artists, faces, timeline,
  };
}

export type HomeData = ReturnType<typeof homeData>;
