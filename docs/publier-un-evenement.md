# Publier, modifier, annuler ou archiver un événement Hoppy Music

Toutes les informations d'événement vivent dans **un seul fichier** : `data/events.json` (photos : `data/photos.json`, images dans `public/assets/images/events/<dossier>/`).
L'accueil, les pages `/sessions/…` et `/festival/…`, l'agenda, la FAQ, le JSON-LD, le sitemap et `llms.txt` sont **construits** depuis ces fichiers par Astro (`npm run build`). Ne jamais recopier une date, un tarif ou un horaire à la main dans une page (`src/pages/`).

## Ajouter un événement (procédure complète)

Trois commandes font le travail mécanique ; le contrôle final liste tout ce qui manque.

1. **Créer le brouillon** :
   ```
   npm run event:new -- --kind session --theme "Électro" --date 2027-03-06 --start 19:00 --end 01:00 --venue "Gymnase Jean Colignon"
   npm run event:new -- --kind festival --date 2027-09-11 --start 15:00 --end 02:00 --venue "…" --city Louvres
   npm run event:new -- --kind festival --year 2027        (festival annoncé, sans date ni page)
   ```
   Calcule l'id, l'adresse de la page, le numéro d'édition, le titre et le décalage horaire de Paris (été/hiver). Une heure de fin plus petite que l'heure de début tombe le lendemain. Un lieu déjà utilisé est recopié avec son adresse ; un nouveau lieu demande `--city` (et si possible `--street`, `--postal`). L'événement est créé en `draft` : invisible sur le site. `--dry` affiche sans rien écrire.
2. **Compléter `data/events.json`** : `description`, `cardText`, `performers` (avec `style`), `genres`, `priceText` et `offers`, `practicalInfo`, `onsite`, `ticketing`. Rien qui ne vienne d'une source validée par l'association.
3. **Photos et affiche** :
   ```
   npm run event:photos -- session-2027-electro "C:/chemin/photos de la soirée" --poster "C:/chemin/affiche.jpg"
   ```
   Redimensionne (1600 px et 800 px, vignette 400 px pour l'affiche), range les fichiers et les déclare dans `data/photos.json`. Reste à écrire pour chaque photo `alt`, `subject`, `performer` si un artiste est dessus, choisir **une** `heroCandidate` horizontale, et retirer le champ `source`.
4. **Contrôler** : `npm run event:check -- session-2027-electro`. Les ✖ bloquent le build ; les – sont des oublis possibles (billetterie, adresse, photo de hero, texte au futur sur une archive…). Puis passer `"publication": "published"`.
5. **Publier** : `npm run build && npm test`, commit, push (ou PR). Rien d'autre à modifier : accueil, agenda, page Sessions/Festival, page de l'événement, Infos pratiques (lieux, FAQ, tarifs), Qui sommes-nous (frise), sitemap, `llms.txt` et JSON-LD se mettent à jour seuls. Quand une date est publiée, « Agenda 2027 à venir » laisse automatiquement place au prochain rendez-vous.
6. **Diffuser** (le même jour) :
   ```
   npm run event:openagenda -- session-2027-electro --send
   npm run event:kit -- session-2027-electro
   ```
   Le premier envoie l'événement sur OpenAgenda (agendas de Louvres, Roissy Pays de France, communes voisines). Il part aussi tout seul : à chaque push sur `main` qui modifie un événement publié et à venir, `.github/workflows/openagenda.yml` le renvoie (secrets `OPENAGENDA_SECRET_KEY` et `OPENAGENDA_AGENDA_UID` du dépôt) et recommite l'uid. `"openagenda": false` sur un événement = fiche gérée à la main, jamais envoyée (festival 2026). Le second écrit `diffusion/<id>.md` (dossier hors Git) : le calendrier daté de J-28 à J+2 et tous les textes prêts à coller, tirés d'`events.json` (post Google, événement Facebook, mail à la mairie, communiqué de presse, message aux artistes, post de remerciement avec le lien des avis). Ce qui manque (lieu, tarifs, billetterie) est listé en tête du kit. Puis, le même jour : demander l'indexation de la page dans Search Console et publier le post « Événement » sur la fiche Google (voir « Diffusion complète » plus bas).

**Après la soirée** : ajouter les photos (étape 3), réécrire `description` et `cardText` au passé, ajouter `pastNote` si souhaité (sans promettre de date non annoncée), passer `ticketing.state` à `closed`. `npm run event:check` signale les formules au futur restées sur une archive. Ajouter aussi 3 à 5 photos sur la fiche Google (aucune où l'on voit des enfants) et publier le post de remerciement du kit, avec le lien des avis.

## Diffusion complète : qui fait quoi, et quand

Tout part de la page du site : chaque relais doit pointer vers son adresse (`https://www.hoppymusic.fr/sessions/<slug>/` ou `/festival/<année>/`). C'est ce qui fait monter le site dans Google. Le kit (`npm run event:kit -- <id>`) contient les textes de chaque ligne.

| Quand | Action | Qui |
|---|---|---|
| Date confirmée | Page publiée, envoi OpenAgenda, kit généré | Claude |
| Date confirmée | Search Console → « Inspection de l'URL » → « Demander une indexation » (Bing : automatique via IndexNow) | Claude |
| Date confirmée | Fiche Google → « Ajouter une mise à jour » → « Événement » (section 1 du kit) | Claude ou l'asso |
| Date confirmée | Événement Facebook avec le lien de la page (section 2) | l'asso |
| Date confirmée | Formulaire Apidae Val d'Oise Tourisme (repris par Grand Roissy et Visit Paris Region) | l'asso |
| J-28 | Mail à la mairie de Louvres (section 3) | l'asso |
| J-21 | Communiqué à la presse locale (section 4), message aux artistes pour qu'ils partagent la page (section 5) | l'asso |
| Billetterie ouverte | `ticketing` à jour, OpenAgenda relancé, kit régénéré, bouton « Réserver » ajouté au post Google, nouvelle demande d'indexation | Claude |
| J-7 | Rappel Instagram et Facebook avec le lien de la page | l'asso |
| Jour J | Affiche A4 `docs/affiche-accueil.pdf` (photos de la soirée + QR code des avis Google) imprimée à l'accueil et au bar. QR seul : `docs/qr-avis-google.png`, lien dans `site.json` → `brand.googleReviews` | l'asso |
| J+2 | Photos sur le site et sur la fiche Google, textes au passé | Claude |
| J+2 | Post de remerciement avec le lien des avis (section 6), réponse à chaque avis | l'asso |
| Changement (horaire, report, annulation) | `events.json` à jour, OpenAgenda relancé, post Google modifié, mot aux relais déjà contactés | Claude, puis l'asso pour les mails |

La fiche Bing Places est synchronisée avec la fiche Google : rien à faire de ce côté. Chaque mois : point Search Console et Bing Webmaster Tools (requêtes, pages indexées, erreurs).

**Photos choisies à la main** (diaporama de l'accueil, en-têtes des pages Agenda, Sessions, Festival, Infos pratiques et Qui sommes-nous, mur « Ceux qui font Hoppy Music », bande du pied de page) : dans `data/site.json`, rubrique `curation` (`homeSlides`, `intros`, `homeFaces`, `footerStrip`). `npm run event:check` vérifie que chaque photo citée existe, qu'aucune ne sert deux fois entre le diaporama, les en-têtes et le pied de page, et rappelle quand la dernière soirée n'y figure pas.

**Tests** : ils décrivent le site à des dates figées de 2026 et travaillent sur les données telles qu'au 01/12/2026 (`tests/snapshot.mjs`). Ajouter un événement ne les casse pas.

## Cycle de publication

1. Modifier `data/events.json` (voir les champs ci-dessous) et, si besoin, `data/photos.json`.
2. Prévisualiser : `npm run dev` → http://localhost:4321/ (la page se recharge à chaque enregistrement). Pour voir le site à une date donnée : `HOPPY_NOW=2027-03-06T18:00:00+01:00 npm run build && npm run preview`.
3. Contrôler : `npm test` (et `npm run build`, qui **refuse** des données ou des photos invalides avec la liste des erreurs).
4. Commit + push sur `main` → Vercel installe (`npm ci`), construit (`npm run build`) et publie `dist/`.

Une tâche GitHub (`.github/workflows/site.yml`) vérifie **toutes les heures** si un événement a changé d'état (à venir → en cours → terminé, billetterie). Si oui, elle commite `data/build-state.json` sur `main`, ce qui relance la construction Vercel : délai max ≈ 1 h + build. Entre-temps, le navigateur retire déjà les boutons de réservation expirés (`data-hide-after`).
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
| `startDate` | si datée | `2027-03-06T19:00:00+01:00` (heure de Paris, **+01:00 l'hiver, +02:00 l'été**, vérifié au build) ou date seule `2027-03-06` |
| `endDate` | recommandé | même format ; peut tomber le lendemain (`…T01:00:00+01:00`) |
| `doorTime` | si connu | ouverture des portes, date-heure de Paris, antérieure ou égale à `startDate` (qui doit alors avoir une heure) |
| `venue` | si connu | `name`, `street`, `postalCode`, `city` (obligatoire), `country`, `note` (précision : « Cour arrière de la Mairie ») — `null` si inconnu, ne rien deviner |
| `performers` | si confirmés | liste de `{ "name": "…" }` + champs optionnels : `style` (« Pop », « Stoner / fuzz »), `slot` (créneau affiché tel quel : « 20h–22h », « Warm up dès 16h »), `description` (une phrase tirée d'une source), `instagram` (URL `https://www.instagram.com/<compte>/`, seulement si le compte est cité par l'organisateur), `type` (`MusicGroup` ou `Person`, seulement si confirmé : sans `type`, pas de balisage `performer`). Aucun autre champ accepté |
| `genres` | conseillé | styles de la soirée, tels que cités par la source |
| `description`, `cardText` | oui / conseillé | texte de la page et de la carte (règles d'écriture : `.claude/skills/anti-ia/SKILL.md`) ; au passé une fois l'événement terminé |
| `seoTitle`, `seoDescription` | optionnel | remplacent le `<title>` et la meta description calculés |
| `offers` / `priceText` | si connus | tarifs numériques en EUR + texte affiché. Pas de balisage d'offre sur une archive |
| `isAccessibleForFree` | si vrai | `true` seulement si l'entrée est gratuite pour **tous** (refusé avec une offre payante). Une gratuité partielle (moins de 18 ans, avant 18h) va dans `priceText` |
| `ticketing` | oui | `state` : `not-announced`, `open` (exige `url`), `closed`, `sold-out` |
| `poster`, `images`, `gallery` | conseillé | chemins `/assets/images/events/<dossier>/…` (fichiers dans `public/assets/images/events/<dossier>/`) + `alt` descriptif (obligatoire). L'affiche reste secondaire : hero, cartes et partages utilisent la photo `heroCandidate` de `data/photos.json` (voir plus bas) |
| `practicalInfo` | si établi | textes : `access` (conditions d'entrée), `venueAccess` (comment entrer dans le lieu), `parking`, `transport`, `accessibility`, `agePolicy`, `food` ; `rules` = liste de règles (« Roller uniquement sur la piste »). Aucun autre champ accepté |
| `onsite` | conseillé | liste `{ "label", "value" }` de ce qu'on trouve sur place |
| `partners` | si cité | phrase de soutien de l'édition (« Avec le soutien de la Ville de Louvres. ») |
| `externalLinks` | optionnel | liste `{ "label", "url" }` (https) : événement Facebook, site d'une association relais… |
| `pastNote` | optionnel | mot affiché après l'événement (pas de chiffre de fréquentation) |
| `updatedAt` | oui | date de la dernière **vraie** modification (sert au `lastmod` du sitemap) |
| `page: false` + `announcedYear` | — | édition annoncée sans date (ex. festival 2027) : affichée « date à venir », sans page ni balisage Event |

Règle interne sans heure de fin : l'événement est considéré terminé le lendemain à 6 h (Paris). Cette heure n'est jamais affichée ni publiée.

## Photos : `data/photos.json`

Une liste par id d'événement (plus `benevoles`, affichée sur `/qui-sommes-nous/`). Chaque photo : `src`, `src800` (variante 800 px ou `null`, sert au `srcset`), `width`, `height`, `alt` (obligatoire, décrit ce qu'on voit), `subject` (`scene`, `public`, `ambiance`, `equipe`, `food`, `merch`, `affiche`, `lieu`), `performer` (nom présent dans `performers` de l'événement, casse libre : la galerie est groupée par artiste), `heroCandidate` (une seule par événement, jamais l'affiche : c'est la photo du hero, des cartes et du partage social), `credit`, `caption` (légende visible, facultative).

Ajouter des photos :
1. Déposer les fichiers dans `public/assets/images/events/<dossier>/` : `photo-NN.jpg` (1600 px de large) et `photo-NN-800.jpg` (800 px), JPEG optimisés.
2. Ajouter une entrée par photo dans `data/photos.json` sous l'id de l'événement (dimensions exactes du fichier 1600 px).
3. `npm run build` refuse une photo sans fichier, sans alt, sans dimensions, attribuée à un artiste absent de la programmation, ou une affiche en `heroCandidate`.

Une information non sourcée ne s'écrit pas : la laisser vide et l'ajouter au registre `docs/validations-editoriales.md`.

## Situations courantes

- **Nouvelle date confirmée** : ajouter l'objet en `draft`, compléter, passer en `published`. Il apparaît automatiquement dans le hero, l'agenda, la page Sessions/Festival et le sitemap.
- **Billetterie ouverte** : `ticketing.state = "open"` + `ticketing.url`. Le bouton « Réserver » disparaît seul à la fin de l'événement.
- **Complet** : `ticketing.state = "sold-out"` → mention « Complet », JSON-LD `SoldOut`, plus de bouton.
- **Changement d'horaire** : modifier `startDate`/`endDate` et `updatedAt`. Prévenir les relais externes (voir `docs/fiche-diffusion.md`).
- **Report sans nouvelle date** : `status = "postponed"` (+ `ticketing.postponementInfo` validé). L'URL reste en ligne.
- **Reprogrammation** : `status = "rescheduled"`, nouvelle `startDate`, ancienne date dans `previousStartDate`.
- **Annulation** : `status = "cancelled"` (+ `ticketing.cancellationInfo` validé). L'URL reste en ligne avec le statut visible.
- **Après l'événement** : rien à faire. Il bascule en archive. Ajouter ensuite les photos (`images`) et, si souhaité, un bilan (`pastNote`).

## Moteurs de recherche

- **Bing (et Copilot, DuckDuckGo, la recherche de ChatGPT)** : automatique. Après chaque mise en ligne, `.github/workflows/indexnow.yml` lance `scripts/indexnow.mjs`, qui envoie à IndexNow les pages dont le contenu a changé. Suivi dans Bing Webmaster Tools → IndexNow. Envoi manuel : onglet Actions de GitHub → « IndexNow » → Run workflow.
- **Google** : n'utilise pas IndexNow et n'a plus de « ping » de sitemap. Le sitemap déclaré dans Search Console suffit en temps normal (Google repasse au bout de quelques jours). Pour une annonce qui compte (nouvelle date, billetterie ouverte, report, annulation) : Search Console → « Inspection de l'URL » → coller l'adresse de la page → « Demander une indexation ». Une minute, à faire une fois par page.

## Agendas extérieurs (OpenAgenda, tourisme, mairies)

Une fois l'événement publié sur le site, on le diffuse. Les agendas du territoire (Louvres, Roissy Pays de France, Écouen, Fosses, Marly-la-Ville, Survilliers, Goussainville, Roissy-en-France, Office de tourisme Grand Roissy) tournent tous sur **OpenAgenda**, dans le réseau de la communauté d'agglomération. Une fiche OpenAgenda bien faite y circule ; le reste se fait par formulaire ou par mail.

### OpenAgenda : mise en place (une seule fois)

1. Créer un compte OpenAgenda au nom de l'association (adresse générique de l'asso, pas une adresse perso).
2. Créer l'agenda « Hoppy Music » (contribution fermée : seule l'asso y publie). Noter son **uid** (Administration → Avancé, ou dans l'adresse de l'API).
3. Clé API : [openagenda.com/settings/apiKey](https://openagenda.com/settings/apiKey) → générer une **clé secrète** (`oa_sk_…`), limitée si possible aux écritures d'événements et de lieux. Elle ne va **jamais** dans le dépôt ni dans un fichier commité.
4. Écrire à support@openagenda.com pour faire valider le compte : non validé, il est limité à 10 écritures par minute et 100 par heure (largement assez pour nous, mais la validation évite les surprises).
5. Faire reprendre l'agenda Hoppy Music par les agendas du territoire (voir le tableau) : soit en partageant chaque événement depuis OpenAgenda (bouton « Partager » → « Sur OpenAgenda »), soit en demandant à l'administrateur de l'agenda d'ajouter « Hoppy Music » à ses **sources** (agrégation automatique, c'est ce que fait déjà la Brasserie d'Orville avec l'agenda de Louvres).

### OpenAgenda : envoyer un événement

```
npm run event:openagenda -- session-2027-electro            (simulation : affiche ce qui serait envoyé)
OPENAGENDA_SECRET_KEY=oa_sk_… OPENAGENDA_AGENDA_UID=12345678 npm run event:openagenda -- session-2027-electro --send
```
Sous PowerShell : `$env:OPENAGENDA_SECRET_KEY='oa_sk_…'; $env:OPENAGENDA_AGENDA_UID='12345678'; npm run event:openagenda -- session-2027-electro --send`.

Festival 2026 : ne pas l'envoyer, la fiche « Hoppy Music Festival » créée à la main sur OpenAgenda est conservée (décision du 02/12/2026).

Plus simple : un fichier `.env.local` à la racine du projet (exclu de Git, jamais publié) contenant les deux lignes `OPENAGENDA_SECRET_KEY=oa_sk_…` et `OPENAGENDA_AGENDA_UID=12345678`. Le script le lit seul : `npm run event:openagenda -- session-2027-electro --send`.

Le script crée ou met à jour le lieu puis l'événement (identifiant externe `hoppymusic/<id>` : relancer après une modification met à jour la fiche, sans doublon) et note l'uid obtenu dans `data/events.json` (`"openagenda": { "agenda": …, "uid": … }`) : à commiter. Textes repris d'`events.json` (titre, `cardText`, description, programmation, tarifs, infos pratiques), photo de hero en URL absolue, lien vers la page du site (`canonicalUrl`), lien HelloAsso quand la billetterie est ouverte. Un report, une annulation ou un « complet » se propage en relançant la commande après la mise à jour d'`events.json`.

### Où déposer l'événement

Relevé du 02/12/2026. « Vérifié » : constaté sur la page de l'agenda.

| Agenda | Comment | Délai / remarque |
|---|---|---|
| Agenda de la ville de Louvres sur OpenAgenda ([openagenda.com/louvres](https://openagenda.com/louvres), uid 89906806) | contribution ouverte à tout compte OpenAgenda, ou partage / source depuis l'agenda Hoppy Music. Vérifié | aucun délai affiché |
| Roissy Pays de France ([openagenda.com/roissy-pays-de-france](https://openagenda.com/roissy-pays-de-france), uid 91962954, affiché sur events.roissypaysdefrance.fr) | « Proposer un événement » = contribution OpenAgenda, modérée. Reprend aussi les agendas des communes du réseau. Vérifié | aucun délai affiché |
| Écouen ([openagenda.com/ecouen](https://openagenda.com/ecouen), uid 65743978), Fosses (21419846), Marly-la-Ville (97995868), Survilliers (52660515), Goussainville (33717866), Roissy-en-France (59753788) | contribution OpenAgenda ouverte. Vérifié | seulement si l'événement concerne leur public |
| Île-de-France ([openagenda.com/ile-de-france](https://openagenda.com/ile-de-france), uid 56500817) | contribution OpenAgenda ouverte. Vérifié | |
| Site de la ville de Louvres (ville-louvres.fr/systeme/agenda) | pas d'OpenAgenda ni de formulaire : mail au service Vie associative (associations@ville-louvres.fr, 01 34 47 34 38) avec la fiche de diffusion, copie à la communication | prévoir 3 à 4 semaines (non affiché, à confirmer avec la mairie) |
| Val d'Oise Tourisme, Office de tourisme Grand Roissy, et par ricochet Visit Paris Region | formulaire **Apidae Event** : [valdoise-tourisme.com, « Inscrire son événement »](https://www.valdoise-tourisme.com/agenda-sortir-en-val-doise/inscrire-son-evenement-dans-lagenda/) ou [grand-roissy-tourisme.com, « Ajouter un événement »](https://www.grand-roissy-tourisme.com/mon-sejour/agenda/ajouter-un-evenement/). Contact et image obligatoires. Une seule saisie suffit. Vérifié | relu par l'équipe, en ligne 24 à 48 h après validation. Modifs et annulations : maj@valdoise-tourisme.com |
| Sortir à Paris | mail à concerts@sortiraparis.com (choix éditorial, rien de garanti) | |
| Le Parisien Val-d'Oise | pas de formulaire d'agenda trouvé : communiqué à la rédaction locale | aucun délai publié ; 2 à 3 semaines avant par prudence |

À chaque dépôt hors OpenAgenda : reprendre la fiche de `docs/fiche-diffusion.md`, donner l'URL de la page du site, et renvoyer un mot en cas de changement d'horaire, de report ou d'annulation.

## Rollback

Toute modification est un commit Git : `git revert <commit>` puis push ; Vercel reconstruit la version précédente.
