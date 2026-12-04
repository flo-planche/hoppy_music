// Types partagés des composants.

/** Rubrique courante (navigation, tab bar). */
export type Section = 'home' | 'agenda' | 'sessions' | 'festival' | 'infos' | 'about';

export interface Crumb { name: string; path: string }

/** Photo normalisée (data/photos.json ou image d'events.json, voir context.mjs `photo()`). */
export interface Photo {
  src: string;
  src800?: string | null;
  width?: number;
  height?: number;
  alt: string;
  subject?: string;
  performer?: string;
  heroCandidate?: boolean;
  credit?: string;
  caption?: string;
}

/** Événement de data/events.json (champs utilisés par les composants ; voir docs/publier-un-evenement.md). */
export interface HoppyEvent {
  id: string;
  slug: string;
  kind: 'session' | 'festival';
  title: string;
  shortTitle?: string;
  theme?: string;
  edition?: number;
  status: string;
  startDate?: string;
  endDate?: string;
  anchor?: string;
  cardText?: string;
  description?: string;
  priceText?: string;
  pastNote?: string;
  partners?: string;
  genres?: string[];
  performers?: Array<{ name: string; style?: string; slot?: string; description?: string; instagram?: string; type?: string; url?: string }>;
  onsite?: Array<{ label: string; value: string }>;
  externalLinks?: Array<{ label: string; url: string }>;
  practicalInfo?: Record<string, string | string[]>;
  offers?: Array<{ label: string; price: number; currency: string }>;
  venue?: { name?: string | null; street?: string | null; postalCode?: string | null; city: string; country?: string; note?: string } | null;
  poster?: Photo;
  images?: Photo[];
  ticketing?: { state: string; url?: string; cancellationInfo?: string; postponementInfo?: string };
  announcedYear?: number;
  /** Fiche OpenAgenda (scripts/event-openagenda.mjs) ; false = fiche gérée à la main, jamais envoyée. */
  openagenda?: { agenda: number; uid: number } | false;
  [key: string]: unknown;
}
