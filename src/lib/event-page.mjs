// Métadonnées SEO d'une page d'événement (title, description, fil d'Ariane, JSON-LD),
// partagées par src/pages/sessions/[slug]/ et src/pages/festival/[slug]/.
import { formatDateShort, eventPath, year } from './events.mjs';
import { eventLd } from './jsonld.mjs';

export function eventMeta(c, e) {
  const fem = e.kind === 'session';
  const past = c.state(e) === 'past';
  const hub = fem ? { name: 'Sessions', path: '/sessions/' } : { name: 'Festival', path: '/festival/' };
  const crumbs = [
    { name: 'Accueil', path: '/' },
    hub,
    { name: fem ? `Session #${e.edition} — ${c.theme(e)}` : `Édition ${year(e)}`, path: eventPath(e) },
  ];
  const dateShort = formatDateShort(e);
  const city = e.venue?.city || 'Louvres';
  const title = e.seoTitle || (fem
    ? `${c.plainName(e)} ${year(e)} à ${city} – ${dateShort.replace(/ \d{4}$/, '')}`
    : `Hoppy Music Festival ${year(e)} à ${city} – ${e.shortTitle}`);
  const description = e.seoDescription || (past
    ? `${fem ? `Retour sur la Hoppy Music Session #${e.edition} (${c.theme(e)})` : `Retour sur le Hoppy Music Festival ${year(e)}`}, le ${dateShort} à ${city} (${c.dept(e)}) : ${e.performers?.length ? 'programmation, ' : ''}lieu, infos et photos.`
    : `${c.plainName(e)} le ${dateShort} à ${city} (${c.dept(e)}) : programmation, horaires, lieu, tarifs et billetterie.`);
  return {
    fem, past, hub, crumbs, title, description,
    eyebrow: fem ? `Hoppy Music Session #${e.edition} · ${year(e)}` : `Hoppy Music Festival · ${e.shortTitle}`,
    statusText: past && e.status === 'scheduled' ? `Archive — ${c.statusLabel(e)}` : c.statusLabel(e),
    jsonld: [eventLd(c, e)],
    transitionName: `event-${e.slug}`,
  };
}
