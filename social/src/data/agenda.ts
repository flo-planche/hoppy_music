// Agenda tiré de data/events.json du site : aucune date recopiée à la main.
import site from '../../../data/events.json';
import type { AgendaItem } from '../components/AgendaText';

interface Ev {
  title?: string;
  publication: string;
  status: string;
  kind: 'session' | 'festival';
  theme?: string;
  startDate?: string;
  venue?: { name?: string | null; street?: string | null; city: string } | null;
}

const MONTHS_FULL = ['JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN', 'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE'];
const MONTHS = ['JANV.', 'FÉV.', 'MARS', 'AVRIL', 'MAI', 'JUIN', 'JUIL.', 'AOÛT', 'SEPT.', 'OCT.', 'NOV.', 'DÉC.'];

export function agendaFromEvents(year: number) {
  const items: AgendaItem[] = (site.events as Ev[])
    .filter(e => e.publication === 'published' && e.status === 'scheduled' && e.startDate?.startsWith(String(year)))
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!))
    .map(e => {
      const [, m, d] = e.startDate!.slice(0, 10).split('-').map(Number);
      return {
        date: `${d} ${MONTHS[m - 1]}`,
        day: d,
        month: MONTHS_FULL[m - 1],
        dm: `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}`,
        theme: (e.theme || 'festival').toLowerCase(),
        kind: e.kind,
        name: e.kind === 'session' ? e.theme || '' : 'Festival',
        num: e.title?.match(/#\d+/)?.[0],
        edition: e.kind === 'festival' ? (site.events as Ev[]).filter(f => f.kind === 'festival' && f.startDate && f.startDate <= e.startDate!).length : undefined,
        place: (e.venue?.name || e.venue?.street || e.venue?.city || '').toUpperCase(),
      };
    });
  return { title: `Agenda ${year}`, subtitle: 'LOUVRES (95)', footer: 'Programmation à venir sur hoppymusic.fr', items };
}
