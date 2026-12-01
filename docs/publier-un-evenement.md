# Publier, modifier, annuler ou archiver un événement Hoppy Music

Toutes les informations d'événement vivent dans **un seul fichier** : `data/events.json`.
L'accueil (hero, « à la une », cartes Sessions, section festival), les pages `/sessions/…`, `/festival/…`, l'agenda, la FAQ, le JSON-LD, le sitemap et `llms.txt` sont **générés** depuis ce fichier. Ne jamais recopier une date, un tarif ou un horaire à la main dans `index.html`.

## Cycle de publication

1. Modifier `data/events.json` (voir les champs ci-dessous).
2. Générer : `node scripts/generate.mjs`
3. Tester : `node --test "tests/*.test.mjs"` puis contrôle visuel avec `node scripts/serve.mjs` → http://localhost:4173/
4. Commit + push sur `main` → Vercel redéploie automatiquement.

Une action GitHub (`.github/workflows/site.yml`) régénère le site **toutes les heures** : quand un événement commence ou se termine, le HTML est recommité et redéployé sans intervention (délai max ≈ 1 h + déploiement). Entre-temps, un petit script navigateur retire déjà les boutons de réservation expirés (`data-hide-after`).
À noter : GitHub suspend les tâches planifiées d'un dépôt sans activité depuis 60 jours ; le réactiver dans l'onglet *Actions* si besoin.

## Champs d'un événement

| Champ | Obligatoire | Rôle |
|---|---|---|
| `id` | oui | identifiant interne unique (`session-2027-electro`) |
| `slug` | oui | fin d'URL, **ne plus le changer une fois publié** (`electro-2027` → `/sessions/electro-2027/`) |
| `kind` | oui | `session` ou `festival` |
| `publication` | oui | `draft` (invisible partout) ou `published` |
| `status` | oui | `scheduled`, `cancelled`, `postponed`, `rescheduled` |
| `edition`, `title`, `shortTitle`, `theme` | oui | numérotation et libellés |
| `startDate` | si datée | `2027-03-06T19:00:00+01:00` (heure de Paris, **+01:00 l'hiver, +02:00 l'été** — vérifié par le générateur) ou date seule `2027-03-06` |
| `endDate` | recommandé | même format ; peut tomber le lendemain (`…T01:00:00+01:00`) |
| `venue` | si connu | `name`, `street`, `postalCode`, `city`, `country` — `null` si inconnu, ne rien deviner |
| `performers` | si confirmés | `{ "name": "…", "style": "…" }` ; ajouter `"type": "MusicGroup"` ou `"Person"` seulement si confirmé (sinon pas de balisage `performer`) |
| `offers` / `priceText` | si connus | tarifs numériques en EUR + texte affiché |
| `ticketing` | oui | `state` : `not-announced`, `open` (exige `url`), `closed`, `sold-out` |
| `poster`, `images`, `gallery` | conseillé | chemins `/assets/images/events/<dossier>/…` + `alt` descriptif |
| `practicalInfo` | si établi | `access`, `parking`, `accessibility`, `agePolicy`, `food` |
| `updatedAt` | oui | date de la dernière **vraie** modification (sert au `lastmod` du sitemap) |
| `page: false` + `announcedYear` | — | édition annoncée sans date (ex. festival 2027) : affichée « date à venir », sans page ni balisage Event |

Règle interne sans heure de fin : l'événement est considéré terminé le lendemain à 6 h (Paris). Cette heure n'est jamais affichée ni publiée.

## Situations courantes

- **Nouvelle date confirmée** : ajouter l'objet en `draft`, compléter, passer en `published`. Il apparaît automatiquement dans le hero, l'agenda, la page Sessions/Festival et le sitemap.
- **Billetterie ouverte** : `ticketing.state = "open"` + `ticketing.url`. Le bouton « Réserver » disparaît seul à la fin de l'événement.
- **Complet** : `ticketing.state = "sold-out"` → mention « Complet », JSON-LD `SoldOut`, plus de bouton.
- **Changement d'horaire** : modifier `startDate`/`endDate` et `updatedAt`. Prévenir les relais externes (voir `docs/fiche-diffusion.md`).
- **Report sans nouvelle date** : `status = "postponed"` (+ `ticketing.postponementInfo` validé). L'URL reste en ligne.
- **Reprogrammation** : `status = "rescheduled"`, nouvelle `startDate`, ancienne date dans `previousStartDate`.
- **Annulation** : `status = "cancelled"` (+ `ticketing.cancellationInfo` validé). L'URL reste en ligne avec le statut visible.
- **Après l'événement** : rien à faire. Il bascule en archive. Ajouter ensuite les photos (`images`) et, si souhaité, un bilan (`pastNote`).

## Rollback

Toute modification est un commit Git : `git revert <commit>` puis push. La configuration ajoutée (`vercel.json` : `trailingSlash: true`) se retire en supprimant le fichier.
