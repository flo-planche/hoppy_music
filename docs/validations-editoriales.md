# Registre des validations éditoriales (à confirmer par l'association)

Aucune de ces informations n'a été inventée ; les champs inconnus restent vides dans `data/events.json` tant qu'ils ne sont pas validés.

| # | Priorité | Sujet | État actuel sur le site | Action |
|---|---|---|---|---|
| V1 | P0 | **Horaire de la Session Jazz** : 17h–1h (site, HelloAsso) vs 17h–22h (fiche mairie) | 17h → 1h conservé | Confirmer l'horaire réel ; demander la correction de la source erronée |
| V2 | P0 | Date et lieu du **festival 2027** | « 3ᵉ édition annoncée pour 2027, date à venir », sans page dédiée | Publier dès confirmation (créer l'objet dans `data/events.json`) |
| V3 | P1 | Orthographe officielle **Gymnase Jean Colignon** et **Espace Culturel Bernard-Dague** (avec ou sans tiret) | Valeurs actuelles conservées | Vérifier auprès de la mairie |
| V4 | P1 | Adresses précises : festival 2024, La Grange à Dîmes (Écouen), Brasserie d'Orville, gymnase ; nom du lieu du festival 2026 (6 rue du 8 Mai 1945) | Ville seule ou rue seule | Compléter `venue` |
| V5 | P1 | Programmation de la Session Jazz (artistes) | « figure sur l'affiche » | Lister les artistes en texte |
| V6 | P1 | Type de chaque artiste (groupe ou personne) pour le balisage `performer` | Non balisé | Ajouter `type` par artiste |
| V7 | P2 | Transports, stationnement, accessibilité PMR, accueil des mineurs, paiement sur place, capacité | « contactez-nous » | Rédiger des réponses validées par lieu/événement |
| V8 | P2 | Tarifs et gratuités des autres éditions (festival 2024/2026, Sessions #2/#3) | Non affichés | Compléter `priceText` si connu |
| V9 | P2 | Droits d'utilisation des photos d'archives | Photos déjà publiées sur l'ancien site | Confirmer les droits / crédits photographes |
| V10 | P2 | Politique vis-à-vis des robots d'entraînement IA (GPTBot, etc.) | Inchangée : tout robot autorisé (`User-agent: *`) | Décision de l'association ; OAI-SearchBot/Googlebot/Bingbot doivent rester autorisés |
| V11 | P2 | Nom légal exact de l'association, adresse du siège | Seule la ville (Louvres, 95380) est publiée | Ne rien ajouter sans validation |
| V12 | P2 | Accès Google Search Console, Bing Webmaster Tools, analytics | Aucun outil de mesure installé | Donner les accès, soumettre `https://www.hoppymusic.fr/sitemap.xml` |
