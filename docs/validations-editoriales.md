# Registre des validations éditoriales (à confirmer par l'association)

Aucune de ces informations n'a été inventée ; les champs inconnus restent vides dans `data/events.json` tant qu'ils ne sont pas validés. Sources : textes et affiches de chaque événement (`docs/évenement/…`), texte de l'association, classement des photos par artiste (`data/photos.json`). Les numéros Q renvoient aux questions du PRD (§6.2).

## Réponses de l'association (02/12/2026)

| # | Réponse | Effet sur le site |
|---|---|---|
| V1 | Horaire Jazz **17h → 1h** confirmé | Données inchangées. Reste à demander à la mairie de corriger sa fiche (17h–22h) |
| V2 | Aucun festival 2027 annoncé : « agenda 2027 à venir » | Entrée `festival-2027` supprimée ; les pages affichent « Agenda 2027 à venir » (saison calculée : année suivante à partir de septembre) |
| V5 | Noms et orthographe des 5 artistes Jazz confirmés | Clos |
| V9 / V20 | Droit à l'image non formalisé ; crédit à afficher : **Mathilde** et **Emmanuel Bonjour** | Crédit général dans le pied de page (`site.json` → `photographers`). Le crédit photo par photo reste « Emmanuel Bonjour » sur le festival 2026, seule attribution connue |
| V4 | Le 4 et le 6 rue du 8 Mai 1945 sont **deux lieux différents** | Données déjà séparées (Espace Culturel Bernard-Dague au 4, Gymnase Jean Colignon au 6). Le nom du lieu du festival 2026 reste à fournir |
| V13 | Artistes du festival 2026 : on garde les pseudos Instagram, rien de plus | Clos |
| V12 | Mesure d'audience souhaitée (pages vues et clics) | Umami (sans cookie) branché, activé dès que l'identifiant du site est fourni (voir `docs/mesure-audience.md`) |
| V11 | Page `/mentions-legales/` créée avec les seuls faits connus (association, ville, hébergeur Vercel, crédits, données) | Fournir le siège, la forme juridique et le nom du responsable de la publication pour la compléter |
| V6 | Le JSON-LD `performer` n'est émis que si le type (groupe ou personne) est connu : seule La Malle l'a | Indiquer pour chaque artiste s'il s'agit d'un groupe ou d'une personne |
| V11 (suite) | Association loi 1901 ; siège pris dans l'Annuaire des Entreprises (INSEE) : 15 rue de Paris, 95380 Louvres ; pas de nom de responsable, pas de SIREN affiché | Mentions légales complétées (« Directeur de la publication : le président de l'association ») ; adresse ajoutée au JSON-LD Organization |
| V6 (suite) | Groupes : Red Mourning, Starmonger, Black Smoke Celebration, Douglas, Ariel Weiss, Flo et Titou, Novy Collectif, Ember Drive. Personnes : Elisa Do Brasil, Imswan, Zdoogy, Randomprogression, Meloww, Isocells, Benjamin Landry | `type` ajouté ; balisage `performer` émis pour eux. Sans réponse : Emile, Jayp, A Lady, Marcelle Julien, AJIL, KOMLILY, artistes Jazz |
| V13 (révisé) | Festival 2026 : noms de scène A Lady, Marcelle Julien, AJIL, KOMLILY, Ember Drive, Benjamin Landry, Randomprogression, chacun lié à son Instagram | `name` remplacé, `instagram` conservé ; le nom est le lien |
| V18 | Randomprogression est le même artiste (Session #2 et festival 2026) ; fin de la Session #2 à 1h | Instagram ajouté sur la Session #2 ; `endDate` 2025-09-14T01:00 |
| V3 / V4 | Lieux : festival 2024 chemin de Chennevières ; Brasserie d'Orville 29 rue de Paris ; Grange à Dîmes place de la Mairie (Écouen), fin 0h ; festival 2026 sur le parking et dans la rue du 8 Mai 1945 (pas de numéro) | Adresses et horaires de fin ajoutés |
| — | Comptes Instagram des autres artistes : à relever dans les posts @hoppymusic_festival. Confirmés : Starmonger (Bandcamp officiel), Tony Bird & Friends (@antoine_tonybird, post Jazz). Platband : pas de réseau social | Starmonger ajouté ; Jazz en attente (voir ci-dessous) |
| V5 (à revoir) | Les posts Instagram de la Session Jazz annoncent : Yepa Quartet (@yepa.quartet), Tony Bird & Friends (@antoine_tonybird), Guillaume Viollet (@guillaume.viollet), Platband. Le site affiche : Guillaume & Jonathan, Plat Band, Random DJ Crew, Tony Bird & Friends, Yep4 | Tranché le 02/12/2026 : noms des posts retenus (Guillaume Viollet, Platband, Tony Bird & Friends, Yepa Quartet, avec leurs Instagram ; Platband sans réseau) ; Random DJ Crew reste, DJ entre les concerts et en fin de soirée. Photos et textes renommés |

## Réponses de l'association (04/12/2026)

| # | Réponse | Effet sur le site |
|---|---|---|
| V1 | On ne demande pas de correction à la mairie | Clos. Le site garde 17h → 1h |
| V4 | Le lieu du festival 2026 est simplement « Rue du 8 Mai 1945 » (Louvres), sans autre nom | Clos. `venue` déjà renseigné ainsi, pas de `name` |
| V6 | Types confirmés : Emile, Jayp, A Lady, AJIL, KOMLILY, Guillaume Viollet en solo ; Marcelle Julien (duo), Platband, Tony Bird & Friends, Yepa Quartet, Random DJ Crew (duo) en groupe | Clos. Tous les artistes ont un `type`, balisage `performer` complet (PR #23) |
| V2 | Festival 2027 : « normalement le 11 septembre 2027 », pas encore arrêté | Rien de publié tant que la date n'est pas confirmée |
| V12 | Search Console, Bing Webmaster Tools et Umami en place | Clos |

## Points ouverts

| # | Priorité | Sujet | État actuel des données | Action |
|---|---|---|---|---|
| V1 | P0 | **Horaire de la Session Jazz** : 17h–1h (site, HelloAsso, affiche) vs 17h–22h (fiche mairie) | 17h → 1h conservé (l'affiche de l'organisateur confirme 1h) | Confirmer ; demander la correction de la fiche mairie (Q1) |
| V2 | P0 | Date et lieu du **festival 2027** | « 3ᵉ édition annoncée pour 2027, date à venir », sans page | Publier dès confirmation (Q2) |
| V3 | P1 | Orthographe **Espace Culturel Bernard-Dague** (site) ou « Bernard Dague » (affiche) ; **Gymnase Jean Colignon** ; casse **Novy Collectif** (texte source : « Novy collectif ») | Valeurs actuelles conservées | Vérifier auprès de la mairie et des artistes (Q5, Q8) |
| V4 | P1 | Adresses : lieu précis du festival 2024 ; nom du lieu du festival 2026 (6 rue du 8 Mai 1945, même adresse que le Gymnase Jean Colignon) ; adresse de la Brasserie d'Orville | **Partiellement résolu** : Session #1 (95440 Écouen, cour arrière de la Mairie, `venue.note`) et Session Roller (6 rue du 8 Mai 1945) complétées | Compléter `venue` (Q7) |
| V5 | P1 | **Programmation Jazz** : orthographe de Guillaume & Jonathan, Plat Band, Random DJ Crew, Tony Bird & Friends, Yep4 (le manifeste photo écrit « YEP4 ») ; ordre et horaires de passage ; style de chacun | Les 5 noms sont dans `performers`, sans style, sans créneau, sans type | Valider les noms ; ne pas rapprocher Random DJ Crew de Randomprogression (Q1) |
| V6 | P1 | Type de chaque artiste (groupe ou personne) pour le balisage `performer` | **La Malle = MusicGroup** (source : « trio parisien »), Session #1 et festival 2024. Aucun autre type renseigné | Ajouter `type` artiste par artiste (Q6) |
| V7 | P2 | Transports, stationnement, accessibilité PMR, accueil des mineurs, paiement sur place, capacité | Session #1 : accès, stationnement, transports d'avril 2025. Session Roller : règlement. Ailleurs : rien | Réponses validées par lieu/événement |
| V8 | P2 | Tarifs des autres éditions | **Partiellement résolu** : festival 2024, festival 2026 (gratuit jusqu'à 18h puis 5 €) et Session Roller (5 €, gratuit moins de 18 ans) en `priceText`. Session #2 : tarif inconnu | Compléter Session #2 (Q4) |
| V9 | P2 | Droits d'utilisation et crédits des photos | Crédit « Emmanuel Bonjour » renseigné pour le festival 2026 uniquement | Confirmer droits, crédits et licence (Q11) |
| V10 | P2 | Politique vis-à-vis des robots d'entraînement IA (GPTBot, etc.) | Inchangée : tout robot autorisé (`User-agent: *`) | Décision de l'association ; OAI-SearchBot/Googlebot/Bingbot doivent rester autorisés |
| V11 | P2 | Nom légal exact de l'association, adresse du siège | Seule la ville (Louvres, 95380) est publiée. `alternateName` « Culture Louvres & Alentours » (forme du logo) | Ne rien ajouter sans validation (Q10) |
| V12 | P2 | Accès Google Search Console, Bing Webmaster Tools, analytics | Aucun outil de mesure installé | Donner les accès, soumettre `https://www.hoppymusic.fr/sitemap.xml` (Q12) |
| V13 | P1 | **Noms de scène du festival 2026** : la source ne donne que des comptes Instagram (@a_lady_music, @marcelle_julien_off, @ajilinsta, @komlily.off, @emberdriveband, @benjaminbbeennjjaammiinn, @randomprogression) | `name` = pseudo Instagram (« @… »), `instagram` = URL reconstruite depuis le pseudo | Valider chaque nom de scène, l'accord pour lier les comptes et la validité des URL (Q6) |
| V14 | P1 | Le festival est-il « annuel » ? Pas d'édition en 2025 | Plus aucun « annuel » ni dans les données ni dans les pages (migration Astro) | Formulation retenue : « éditions 2024 et 2026 » |
| V15 | P1 | « Plusieurs scènes » au festival (accueil) | Aucune source ; Session Roller : « 1 grande scène » | Retirer, ou confirmer |
| V16 | P1 | Session Roller : fin annoncée à 2h, dernier set à 1h | `endDate` 2h, créneau Isocells 23h30–1h | Confirmer |
| V17 | P2 | Session #1 : le texte source dit « Hoppy Music Festival avec La Malle + Ariel Weiss » ; date du 18/04/2025 absente du texte ; rôle d'« À qui le tour 95 » | Mention « en collaboration avec » retirée ; lien `externalLinks` vers aquiletour95.com | Confirmer nom, date et rôle (Q3) |
| V18 | P2 | Session #2 : tarif, heure de fin ; Randomprogression est-il le même artiste qu'au festival 2026 ? | Début 16h, pas de fin ; pas de compte Instagram sur la Session #2 | Confirmer (Q4) |
| V19 | P2 | Date de création de l'association (2023 = rencontre ou déclaration ?) | `foundingYear: 2023` | Confirmer |
| V20 | P2 | Bénévoles : missions, prénoms, accord pour des légendes nominatives ; droit à l'image du public (photos Jazz et équipe) | Aucune légende nominative | Q11 |
| V21 | P2 | « Grand festival open air » et « scènes ouvertes » (texte asso) : Hoppy Music ou autres activités de l'association ? | Non repris dans les données | Q9 |
| V22 | P3 | Lien Facebook court du festival 2026 `https://fb.me/e/68LZyV0mZ` : URL canonique de l'événement | Conservé tel quel dans `externalLinks` | Remplacer par l'URL facebook.com/events/… |
| V23 | P2 | Partenaires à citer (Brasserie d'Orville, Ville de Louvres, Photonkaustic, foodtrucks) | Cités seulement dans l'édition concernée (`onsite`, `partners`) | Q13 |

## Textes erronés des anciens gabarits : corrigés (migration Astro, 01/12/2026)

Les phrases suivantes ont été retirées des pages lors du passage à Astro ; `tests/build.test.mjs` vérifie qu'elles ne reviennent pas dans le HTML construit :

- « annuel » / « Chaque année » (festival) : remplacé par les éditions réelles, calculées depuis les données (« éditions 2024 et 2026, prochaine annoncée pour 2027 »), dans le hub festival, la FAQ, l'accueil et `llms.txt`. Seule reste l'ambition de l'association (« revenir chaque année en grandissant »), tirée de son texte.
- « plusieurs scènes » (carte Festival de l'accueil) : retiré.
- « bar, brasserie, gymnase » : remplacé par les lieux réels (accueil) ou la liste générée des Sessions et de leurs lieux (`/sessions/`).
- « un village d'artisans » attribué à chaque édition : limité à 2026.
- « Souvent gratuites ou accessibles » : remplacé par « les conditions d'entrée varient d'une Session à l'autre ».
- V14 (« annuel ») et V15 (« plusieurs scènes ») sont donc clos côté site ; restent à confirmer auprès de l'association pour les supports externes.
