# Mesure d'audience

Outil : **Umami Cloud** (offre gratuite : 100 000 événements par mois, 3 sites). Il ne pose pas de cookie, ne garde pas d'adresse IP et ne suit pas les visiteurs d'un site à l'autre, donc pas de bandeau de consentement (exemption CNIL pour la mesure d'audience strictement statistique). Une mention figure dans le pied de page.

## Activer

1. Créer un compte sur https://cloud.umami.is (choisir l'hébergement UE si proposé), ajouter le site `www.hoppymusic.fr`.
2. Copier l'identifiant du site (UUID, dans *Settings → Websites → Edit*).
3. Dans Vercel (projet `hoppy-music` → *Settings → Environment Variables*), ajouter pour **Production** :
   - `PUBLIC_UMAMI_WEBSITE_ID` = l'UUID ;
   - facultatif : `PUBLIC_UMAMI_SRC` si Umami donne une autre adresse de script que `https://cloud.umami.is/script.js`.
4. Relancer un déploiement de production. Le script n'est chargé que si l'identifiant existe, et ne compte que sur `www.hoppymusic.fr` (pas les previews ni le local).

Sans identifiant, rien n'est chargé et le site fonctionne à l'identique.

## Ce qui est mesuré

Les pages vues sont comptées automatiquement, y compris les navigations sans rechargement. Les clics sont envoyés par `src/scripts/analytics.ts` :

| Événement | Quand | Détails envoyés |
|---|---|---|
| `billetterie` | clic vers une billetterie HelloAsso | page, zone, lien |
| `helloasso` | clic vers HelloAsso hors billetterie (don, adhésion) | page, zone, lien |
| `reseau-social` | clic vers Instagram ou Facebook | réseau, page, zone |
| `contact-email` | clic sur l'adresse e-mail | page, sujet |
| `lien-sortant` | tout autre site externe | site, page |
| `carte-evenement` | clic sur une carte d'événement | page d'arrivée, page de départ |
| `navigation` | clic dans le menu, la barre mobile, le haut de page ou le pied de page | page d'arrivée, zone |
| `photo-agrandie` | ouverture d'une photo en grand | page |
| `filtre-agenda` | filtre Festival / Sessions de l'agenda | filtre |
| `pause-animation` | bouton pause du diaporama ou du bandeau | page |
| `lecture-75` | page lue aux trois quarts | page |
| `page-introuvable` | arrivée sur la page 404 | adresse demandée |
| nom libre | lien portant `data-track="…"` | page, zone |

Pour suivre un nouveau lien précis, ajouter `data-track="nom-court"` dans le HTML.
