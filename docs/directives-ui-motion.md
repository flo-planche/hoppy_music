# Directives UI et motion — Hoppy Music

Document de référence pour tous les développeurs (humains ou agents). À lire avec `.claude/skills/anti-ia/SKILL.md`, `_bmad-output/planning-artifacts/ux-design.md` et les recettes de `docs/veille/`.

## 1. Intention

Le site doit donner l'impression d'entrer dans une salle de concert : noir profond, lumière qui vient des photos, typographie de titre énorme, mouvement qui suit la musique (attaque nette, relâchement lent). Rien de générique, rien de « template ».

- Fond `#181617`, texte `#FBFCFB`, secondaire `#A0A0A0`. Aucune couleur d'accent en UI : la couleur vient des photos et du symbole houblon (dégradé `#F0A830 → #F04854 → #CC3F7E → #8454A0 → #3C90A8`, réservé au houblon, au rideau de transition et au logo).
- Titres Reem Kufi 700 en capitales ; corps Quattrocento Sans ; le mot « Session » toujours en Permanent Marker.
- Photos réelles uniquement (manifeste `data/photos.json`), plein cadre, recadrages francs. Les affiches sont secondaires.

## 2. Transitions de page (obligatoire)

On ne voit jamais de page blanche ni de rechargement sec. Le site reste multi-pages (chaque URL est une vraie page HTML, bon pour le SEO) mais la navigation est animée.

1. **View Transitions entre documents** (Chrome/Edge 126+, Safari 18.2+) dans le CSS commun :
   ```css
   @view-transition { navigation: auto; }
   ```
   - Animation par défaut : l'ancienne page se retire (léger zoom arrière + fondu, 350 ms, `cubic-bezier(0.7, 0, 0.84, 0)`), la nouvelle entre par un masque qui s'ouvre de bas en haut (`clip-path: inset(100% 0 0 0)` → `inset(0)`, 650 ms, `cubic-bezier(0.16, 1, 0.3, 1)`).
   - **Éléments partagés** : la photo d'une carte d'événement et le hero de la page d'événement portent le même `view-transition-name: event-<slug>` → la photo « s'agrandit » en hero. Même chose pour le titre (`event-title-<slug>`) et le logo de la nav (`site-logo`), qui reste fixe pendant la transition.
   - Types de transition via `pagereveal`/`pageswap` (`event.viewTransition.types`) : `to-detail` (carte → page), `to-list` (retour), `default`.
2. **Repli JS** (Firefox et navigateurs sans support) dans `src/scripts/` (initialisation via `onPage`, compatible avec le ClientRouter d'Astro) : interception des clics sur liens internes (même origine, sans `target`, sans modificateur clavier, pas d'ancre seule), animation d'un rideau noir avec le symbole houblon (GSAP, 450 ms), puis `location.href`. À l'arrivée, le rideau se lève. Le bouton retour du navigateur doit rester fonctionnel (pas de SPA).
3. **Navigation instantanée** : préchargement Astro (`prefetchAll`, le ClientRouter remplace les règles de spéculation)
   ```html
   <script type="speculationrules">{"prerender":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>
   ```
   (exclure les liens externes et `#ancres`). Les pages sont statiques, le prérendu est sans risque.
4. **Accessibilité** : avec `prefers-reduced-motion: reduce`, transitions réduites à un fondu de 150 ms, pas de rideau, pas de zoom. Le focus est placé sur le `<h1>` (ou `main`) de la nouvelle page. Le titre de page change normalement (vraie navigation).
5. **Perf** : la transition ne doit jamais retarder l'affichage du contenu de plus de 700 ms ; pas de préchargement d'images lourdes hors prérendu.

## 3. Motion dans les pages

Stack (versions épinglées, chargées en `defer` depuis jsDelivr, uniquement où c'est utile) :
- GSAP `3.15.1` + ScrollTrigger + SplitText (gratuits) : `https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js`, `.../ScrollTrigger.min.js`, `.../SplitText.min.js`
- Lenis `1.3.27` pour le défilement doux : `https://cdn.jsdelivr.net/npm/lenis@1.3.27/dist/lenis.min.js` (désactivé si `prefers-reduced-motion`)
- Three.js `0.160.0` : déjà utilisé pour le logo en particules de l'accueil (à conserver, éventuellement réinterprété).

Règles :
- **Rythme varié** : pas le même fondu partout. Titres : lettres/lignes qui montent derrière un masque (SplitText, stagger 0,03 s). Photos : révélation par `clip-path` + léger dézoom. Listes : stagger court. Chiffres (dates) : apparition sèche.
- **Hero** : photo plein écran avec parallax lent (ScrollTrigger `scrub`), titre géant qui se découpe, indicateur de scroll.
- **Bandeau défilant** (marquee) des noms d'artistes d'une édition, vitesse liée au scroll.
- **Galeries** : grille éditoriale asymétrique, survol = zoom lent + légende ; lightbox avec transition FLIP depuis la vignette.
- **Cartes** : inclinaison/parallax légère de la photo au survol (desktop seulement), pas d'ombres portées génériques.
- **Curseur** : pas de curseur custom intrusif ; au mieux un libellé « Voir » qui suit le pointeur sur les galeries (desktop, `pointer: fine`).
- **Easing maison** : attaque `cubic-bezier(0.16, 1, 0.3, 1)` (expo out), sortie `cubic-bezier(0.7, 0, 0.84, 0)`. Durées 0,35 s à 1,2 s.
- Tout le contenu reste lisible sans JS (pas de `opacity: 0` sans classe `.js` sur `<html>`).
- `prefers-reduced-motion` : aucune animation de position/échelle, seulement des fondus courts ; pas de Lenis ; pas de parallax.

## 4. Mise en page

- Grilles éditoriales asymétriques (12 colonnes desktop), grandes respirations, textes courts en colonne étroite.
- Typographie de titre très grande (clamp jusqu'à ~9vw sur le hero), interlignage serré.
- Breakpoints existants : 1024 px (tab bar mobile) et 640 px.
- Composants existants à réutiliser autant que possible : `festival-section`, `festival-header`, `festival-block`, `lineup-grid`, `session-card`, `past-card`, `btn-primary`, `btn-secondary`, tab bar mobile.
- À éviter : sections héros identiques sur toutes les pages, grilles de 3 cartes « features », glassmorphism partout, dégradés violets, ombres génériques.

## 5. Critères d'acceptation motion

- Navigation entre deux pages internes sans flash blanc, dans Chrome, Safari et Firefox (repli).
- Carte d'événement → page d'événement : la photo se transforme en hero (Chrome/Safari).
- Lighthouse mobile : pas de régression de LCP/CLS par rapport à la phase 1 ; CLS < 0,1.
- `prefers-reduced-motion` respecté partout (tester avec l'émulation DevTools).
- Aucune erreur console ; le site fonctionne si le CDN GSAP est indisponible (contenu visible, navigation classique).
