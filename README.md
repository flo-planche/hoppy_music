# Hoppy Music — www.hoppymusic.fr

Site statique [Astro 7](https://docs.astro.build) hébergé sur Vercel. Chaque URL est une vraie page HTML (SEO/GEO) ; la navigation entre pages se fait sans rechargement (`<ClientRouter />`, View Transitions) avec un rideau aux couleurs du houblon et la photo d'une carte qui devient le hero de l'événement.

## Commandes (Node ≥ 22.23, npm)

| Commande | Rôle |
|---|---|
| `npm ci` | installe les dépendances (versions épinglées, `package-lock.json`) |
| `npm run dev` | serveur de dev → http://localhost:4321/ (recharge quand `data/*.json` change) |
| `npm run build` | construit `dist/` ; **échoue si les données ou les photos sont invalides** |
| `npm run preview` | sert `dist/` |
| `npm test` | tests logiques + 4 builds Astro réels à horloge figée (≈ 30 s) |
| `npm run check` | `astro check` (types TS/Astro) |
| `npm run state-hash` | empreinte des états des événements (utilisée par la tâche horaire) |

Horloge : `HOPPY_NOW=2026-11-21T16:59:00+01:00 npm run build` construit le site tel qu'il doit apparaître à cet instant (sans variable : heure du build).

## Où sont les choses

```
data/                 source de vérité éditoriale (lue au build, jamais recopiée à la main)
  events.json         événements : voir docs/publier-un-evenement.md
  photos.json         manifeste des photos réelles (alt, artiste, heroCandidate…)
  site.json           association, marque, réseaux, image par défaut
  build-state.json    empreinte des états (écrite par la tâche horaire, ne pas modifier)
public/assets/        images (servies telles quelles), favicon
src/lib/              logique sans rendu : events.mjs (dates Europe/Paris, états, CTA, validation),
                      data.mjs (chargement + validation + horloge), context.mjs (libellés FR, photos),
                      jsonld.mjs, technical.mjs (sitemap/robots/llms + registre STATIC_PAGES),
                      event-page.mjs (SEO des pages d'événement), text.mjs, images.mjs, types.ts
src/layouts/BaseLayout.astro   <head> SEO, nav, tab bar, footer, lightbox, ClientRouter
src/components/       briques réutilisables (voir ci-dessous) ; layout/ (Nav, TabBar, Footer), home/
src/scripts/          JS client : site.ts (entrée), lifecycle.ts (onPage), motion.ts (GSAP + Lenis +
                      révélations), transitions.ts (rideau, focus), lightbox.ts
src/styles/           global.css (tokens + styles partagés), motion.css (transitions), home.css, pages/*.css
src/pages/            une page = un fichier ; sitemap.xml.ts, robots.txt.ts, llms.txt.ts
tests/                events/data (logique), build.test.mjs (HTML produit)
scripts/              state-hash.mjs (tâche horaire), serve.mjs (serveur « comme Vercel » pour les tests)
```

## Travailler sur une page (refonte en parallèle)

Chaque dev **possède** son fichier `src/pages/<page>` et sa feuille `src/styles/pages/<page>.css` (importée par la page), plus d'éventuels composants dans `src/components/<page>/`. On ne modifie `BaseLayout`, `global.css`, `motion.css`, `src/lib/` et les composants partagés qu'en concertation (ou par PR dédiée).

- Données : `const c = getSite()` (`src/lib/data.mjs`) donne les données validées et les helpers : `c.lists.upcoming()`, `c.heroPhoto(e)`, `c.dateLine(e)`, `c.ticketLink(e)`, `c.state(e)`… Ne jamais écrire en dur une date, un tarif ou un nom d'artiste.
- SEO : passer `title`, `description`, `path`, `image` (photo réelle), `jsonld`, `breadcrumbs` à `BaseLayout`. Une nouvelle page indexable doit être ajoutée à `STATIC_PAGES` (`src/lib/technical.mjs`) ; le test de build le vérifie.
- Scripts : `<script>` dans la page, initialisation via `onPage(selector, init)` (`src/scripts/lifecycle.ts`), qui renvoie une fonction de nettoyage. Ne pas écouter `DOMContentLoaded` (la page n'est chargée qu'une fois).
- Motion : `import { gsap, ScrollTrigger, SplitText, lenis, MOTION_OK } from '../scripts/motion'` (déjà initialisés). Pour un effet simple : `<Reveal variant="lines|clip|stagger|up|fade|pop">`. Respecter `prefers-reduced-motion` et `docs/directives-ui-motion.md`.
- Transition carte → page : la photo de carte et le hero de l'événement portent `view-transition-name: event-<slug>` (déjà fait par `EventCard` et `HeroPhoto`). Un nom par page au plus : `transitionName={false}` pour un doublon.
- Textes : `.claude/skills/anti-ia/SKILL.md` ; faits à valider : `docs/validations-editoriales.md`.

### Composants (`src/components/`)

| Composant | Props principales |
|---|---|
| `HeroPhoto` | `photo`, `transitionName?`, `sizes?`, `height?` ; slot = contenu superposé (h1…) |
| `PhotoCard` | `photo`, `href?` \| `lightbox?` (groupe), `caption?`, `transitionName?`, `ratio?`, `sizes?`, `decorative?` |
| `EventCard` | `event`, `variant` (`card` \| `row`), `transitionName?` (`false` = aucun), `headingLevel?`, `id?`, `showText?` |
| `Gallery` | `photos`, `group`, `performers?` (ordre), `groupByPerformer?`, `headingLevel?`, `othersLabel?` |
| `Lightbox` | aucune (placée par BaseLayout ; s'ouvre sur tout `a[data-lightbox]`) |
| `InfosPratiques` | `event`, `title?`, `showTitle?` |
| `Lineup` | `event`, `past?`, `title?`, `headingLevel?` (liens Instagram `rel="noopener"`) |
| `PosterThumb` | `event`, `width?` (affiche secondaire, ouvre la lightbox) |
| `CtaBand` | `event`, `ticketLabel?`, `showHub?` (ouvert / complet / annulé / reporté / passé) |
| `EmptyState` | `socials?` ; slot = message |
| `Breadcrumb` | `crumbs` (le JSON-LD vient de `BaseLayout breadcrumbs`) |
| `PageHero` | `crumbs?`, `eyebrow?`, `title` \| `titleHtml`, `lead?` |
| `Reveal` | `as?`, `variant?`, `delay?` |
| `SocialLinks` | aucune (« Instagram et Facebook ») |

## Fraîcheur des états

Le HTML est statique : un événement qui commence ou se termine doit provoquer un rebuild. La tâche horaire GitHub (`.github/workflows/site.yml`) calcule l'empreinte des états et commite `data/build-state.json` sur `main` seulement si elle change, ce qui relance le déploiement Vercel. Entre-temps, le navigateur retire les boutons de réservation expirés (`data-hide-after`). Sur push/PR : `npm ci`, `npm test`, `npm run build`, `npm run check`.

## Publier

- Événement, photos : `docs/publier-un-evenement.md`
- Informations à valider : `docs/validations-editoriales.md`
- Directives visuelles et motion : `docs/directives-ui-motion.md`, `docs/veille/motion-recettes.md`

L'ancienne URL `/association/` redirige (308/301 permanent, `vercel.json`) vers `/qui-sommes-nous/`.
