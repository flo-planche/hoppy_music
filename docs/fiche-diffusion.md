# Fiche de diffusion d'un événement (modèle)

Plus besoin de remplir ce modèle à la main : `npm run event:kit -- <id>` produit la fiche et tous les textes (post Google, Facebook, mairie, presse, artistes, avis) à partir de `data/events.json`. Calendrier et répartition des rôles : `docs/publier-un-evenement.md`, « Diffusion complète ». Le modèle ci-dessous reste comme liste des informations à réunir.

À remplir depuis `data/events.json` et à transmettre aux relais : Ville de Louvres, agendas du territoire, Grand Roissy Tourisme si pertinent, HelloAsso, presse locale, partenaires. Ne rien publier à leur place sans accès ni accord. Les agendas sur OpenAgenda (Louvres, Roissy Pays de France, communes voisines, Île-de-France) se remplissent avec `npm run event:openagenda` : liste et méthode dans `docs/publier-un-evenement.md`, « Agendas extérieurs ».

- **Nom** : Hoppy Music Session #N — Thème / Hoppy Music Festival AAAA
- **Organisateur** : association Culture Louvres et Alentours (Louvres, 95380)
- **Date et horaires** : jour, date, heure de début → heure de fin (préciser si la soirée finit le lendemain)
- **Lieu** : nom officiel, adresse complète, ville
- **Tarifs** : par catégorie (ex. adulte / moins de 18 ans), conditions
- **Billetterie** : lien HelloAsso (ou « vente sur place uniquement » si validé)
- **Texte court (≈ 200 caractères)** : …
- **Texte long (≈ 800 caractères)** : …
- **Visuel** : affiche + photo (avec crédits)
- **URL officielle à citer** : `https://www.hoppymusic.fr/sessions/<slug>/` ou `/festival/<année>/`

Demander à chaque relais : de pointer vers l'URL officielle ci-dessus, et de mettre à jour toute modification (horaire, annulation, report).

## Mises à jour externes en attente

- Mairie de Louvres — Session Jazz : horaire affiché 17h–22h, à aligner après validation (V1 du registre).
- Mettre à jour les liens des relais vers `https://www.hoppymusic.fr/sessions/jazz-2026/` (au lieu de l'accueil).
