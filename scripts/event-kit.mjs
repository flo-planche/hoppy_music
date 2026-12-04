// Kit de diffusion d'un événement : calendrier et textes prêts à coller pour tout ce qui
// se fait hors du site (fiche Google, événement Facebook, mairie, presse, artistes, avis).
//
//   node scripts/event-kit.mjs <id>          écrit diffusion/<id>.md (dossier exclu de Git) et l'affiche
//
// Tout est tiré de data/events.json et data/site.json : rien n'est inventé. Un champ manquant
// (lieu, tarifs, billetterie) apparaît « [à compléter] » et est listé en tête du kit.
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readJson, parseArgs, fail } from './event-lib.mjs';
import { eventPath, hasTime, toInstant, formatDateLong, formatHours, endsNextDay, capitalize } from '../src/lib/events.mjs';
import { lcfirst, listFr } from '../src/lib/text.mjs';
import { noDash } from './event-openagenda.mjs';

const TODO = '[à compléter]';
const DAY = 864e5;
const fmtDay = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' });
const fmtNum = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' });

/** Date relative au jour J (« J-30 : ven. 23 oct. »), jamais dans le passé sans le signaler. */
function jour(start, n, now) {
  const t = start + n * DAY;
  const label = n === 0 ? 'Jour J' : n < 0 ? `J${n}` : `J+${n}`;
  return `${label} (${fmtDay.format(new Date(t))}${t < now - DAY ? ', date passée' : ''})`;
}

const cut = (s, max) => (s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…');

export function buildKit(event, site, now = Date.now()) {
  if (!event.startDate || !hasTime(event.startDate)) throw new Error(`${event.id} : date et heure de début requises`);
  const url = site.baseUrl + eventPath(event);
  // Liens suivis dans Umami (rubrique Campagnes) : d'où viennent les visites. Mairie et presse gardent l'adresse nue.
  const tag = (source, medium) => `${url}?utm_source=${source}&utm_medium=${medium}&utm_campaign=${event.id}`;
  const start = toInstant(event.startDate);
  const o = site.organization;
  const v = event.venue;
  const missing = [];
  const need = (val, label) => { if (val) return val; missing.push(label); return TODO; };

  const title = noDash(event.title, ' : ');
  // « la Hoppy Music Session #4 : Jazz », « le Hoppy Music Festival 2026 » (nom propre, majuscule gardée).
  const the = (event.kind === 'festival' ? 'le ' : 'la ') + title;
  const atThe = (event.kind === 'festival' ? 'au ' : 'à la ') + title;
  const date = capitalize(formatDateLong(event));
  const hours = formatHours(event, ' à ');
  const when = `${date}${hours ? `, de ${hours}` : ''}${endsNextDay(event) ? ' (fin dans la nuit)' : ''}`;
  const place = v ? [v.name, v.street, [v.postalCode, v.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') : need(null, 'lieu (venue)');
  const price = need(event.priceText && noDash(event.priceText), 'tarifs (priceText)');
  const open = event.ticketing?.state === 'open' && event.ticketing.url;
  const ticket = open ? event.ticketing.url : null;
  if (!open) missing.push('billetterie pas encore ouverte (ticketing.state = open + url) : relancer le kit à l\'ouverture');
  const artists = (event.performers || []).map(p => `${p.name}${p.style ? ` (${lcfirst(noDash(p.style))})` : ''}`);
  const lineup = artists.length ? listFr(artists) : need(null, 'programmation (performers)');
  const short = noDash(event.cardText || '');
  const desc = noDash(event.description || need(null, 'description'));
  const insta = (event.performers || []).filter(p => p.instagram);
  const reviews = site.brand?.googleReviews;
  if (!reviews) missing.push('lien des avis Google (site.json, brand.googleReviews)');

  const gbpText = cut([desc, `Au programme : ${lineup}.`, `Tarifs : ${price}.`, ticket ? 'Réservation en ligne sur HelloAsso.' : `Toutes les infos : ${tag('google', 'fiche')}`].join('\n\n'), 1500);

  const md = `# Kit de diffusion : ${title}

${when}
${place}
Page officielle : ${url}

${missing.length ? `**À compléter avant diffusion :**\n${missing.map(m => `- ${m}`).join('\n')}\n` : 'Données complètes.\n'}
## Calendrier

| Quand | Quoi | Qui |
|---|---|---|
| Dès la date confirmée | Page publiée sur le site, envoi OpenAgenda (\`npm run event:openagenda -- ${event.id} --send\`), indexation Google demandée (Search Console) | Claude |
| Dès la date confirmée | Post « Événement » sur la fiche Google (section 1) | Claude, ou l'asso dans Google Business |
| Dès la date confirmée | Événement Facebook (section 2) | l'asso |
| Dès la date confirmée | Formulaire Apidae Val d'Oise Tourisme (une saisie, reprise par Grand Roissy) | l'asso |
| ${jour(start, -28, now)} | Mail à la mairie de Louvres (section 3) | l'asso |
| ${jour(start, -21, now)} | Communiqué à la presse locale (section 4) | l'asso |
| ${jour(start, -21, now)} | Message aux artistes (section 5) | l'asso |
| Ouverture de la billetterie | \`ticketing\` à jour sur le site, OpenAgenda relancé, bouton « Réserver » ajouté au post Google, kit régénéré | Claude |
| ${jour(start, -7, now)} | Rappel sur Instagram et Facebook, avec le lien de la page | l'asso |
| ${jour(start, 0, now)} | QR code « Laissez-nous un avis » au bar et à l'accueil (\`docs/qr-avis-google.png\`) | l'asso |
| ${jour(start, 2, now)} | Photos sur le site (\`npm run event:photos\`), textes passés au passé, photos sur la fiche Google (aucune avec des enfants) | Claude |
| ${jour(start, 2, now)} | Post de remerciement avec le lien des avis (section 6), réponse à chaque avis reçu | l'asso |

## 1. Fiche Google : post « Événement »

- **Titre** (58 caractères max) : ${cut(title, 58)}
- **Début** : ${fmtNum.format(new Date(start))}${hours ? `, ${hours.split(' à ')[0]}` : ''}
- **Fin** : ${event.endDate ? `${fmtNum.format(new Date(toInstant(event.endDate)))}${hasTime(event.endDate) ? `, ${hours.split(' à ')[1] || ''}` : ''}` : TODO}
- **Photo** : la photo de hero de l'événement (pas l'affiche seule)
- **Bouton** : ${ticket ? `« Réserver » → ${ticket}` : `« En savoir plus » → ${tag('google', 'fiche')}`}
- **Description** :

${gbpText}

## 2. Événement Facebook

- **Nom** : ${title}
- **Date et heure** : ${when}
- **Lieu** : ${place}
- **Lien billetterie** : ${ticket || tag('facebook', 'evenement')}
- **Description** :

${desc}

Au programme : ${lineup}.
Tarifs : ${price}.
${short ? `${short}\n` : ''}
Toutes les infos : ${tag('facebook', 'evenement')}
Organisé par l'association ${o.name}.

## 3. Mail à la mairie de Louvres

**À** : associations@ville-louvres.fr (copie : service communication)
**Objet** : Agenda de la ville : ${title}, ${formatDateLong(event)}

Bonjour,

L'association ${o.name} organise ${the} le ${formatDateLong(event)}${hours ? `, de ${hours}` : ''}. Pourriez-vous l'ajouter à l'agenda de la ville ?

- Lieu : ${place}
- Programmation : ${lineup}
- Tarifs : ${price}
- Billetterie : ${ticket || 'annoncée sur la page officielle'}
- Page officielle, à citer en lien : ${url}

L'événement est aussi publié sur OpenAgenda (agenda Hoppy Music). Une photo est disponible sur demande. Nous vous préviendrons en cas de changement.

Merci et bonne journée,
L'association ${o.name}

## 4. Communiqué de presse

**À** : rédactions locales (Le Parisien Val-d'Oise, La Gazette du Val-d'Oise), avec une photo en pièce jointe.
**Objet** : ${title}, le ${formatDateLong(event)} à ${v?.city || TODO}

**${title}**
${when}, ${place}.

${desc}

Au programme : ${lineup}.

Infos pratiques : ${price}.${ticket ? ` Billetterie : ${ticket}.` : ''}

Hoppy Music est un projet de l'association ${o.name}, créée en ${o.foundingYear} à ${o.city} (${o.department}). Il organise le Hoppy Music Festival, en septembre, et les Hoppy Music Sessions, des soirées à thème entre deux festivals.

Contact presse : ${site.baseUrl}/qui-sommes-nous/#contact
Photos et infos : ${url}

## 5. Message aux artistes

Bonjour ! La page de la soirée est en ligne : ${tag('instagram', 'artistes')}
Si vous pouvez la partager (story, post ou lien en bio), ça nous aide beaucoup à être trouvés sur Google. Pensez à nous identifier : @${(site.socials.find(s => s.name === 'Instagram')?.url || '').match(/instagram\.com\/([^/]+)/)?.[1] || 'hoppymusic_festival'}.
À très vite !

${insta.length ? `Comptes Instagram connus : ${insta.map(p => `${p.name} ${p.instagram}`).join(' ; ')}` : 'Aucun compte Instagram renseigné pour les artistes.'}

## 6. Après la soirée : merci et avis

Merci à tous d'être venus ${atThe} ! Les photos arrivent sur le site : ${tag('instagram', 'remerciement')}
Si la soirée vous a plu, un avis Google nous aide énormément : ${reviews || TODO}
`;
  return md;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const id = args._[0];
  if (!id) fail('Usage : node scripts/event-kit.mjs <id>');
  const event = readJson('events.json').events.find(e => e.id === id);
  if (!event) fail(`Événement « ${id} » introuvable dans data/events.json`);
  if (event.publication !== 'published') fail(`${id} est en brouillon : publier l'événement sur le site d'abord.`);
  let md;
  try { md = buildKit(event, readJson('site.json')); } catch (e) { fail(e.message); }
  mkdirSync('diffusion', { recursive: true });
  writeFileSync(`diffusion/${id}.md`, md, 'utf8');
  console.log(md);
  console.log(`\n→ Kit écrit dans diffusion/${id}.md`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
