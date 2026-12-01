# Sites de référence pour Hoppy Music

Veille du 2026-12-01. Chaque site a été ouvert ce jour-là (capture d'écran desktop 1280 px + lecture du HTML). Les captures ne sont pas conservées. Le mouvement n'a pas pu être jugé sur capture fixe : quand une librairie est citée, elle a été repérée dans le code source de la page d'accueil.

On emprunte des **patterns** (une idée de mise en page, un format, un comportement), jamais des visuels, des textes ou du code.

| # | Site | Type | Ce qu'on leur emprunte | Ce qu'on laisse |
|---|---|---|---|---|
| 1 | [Jazz à la Villette](https://www.jazzalavillette.com/) | Festival jazz, Paris | Fond noir, vidéo live plein cadre (un musicien sur scène) avec boutons **son** et **pause** visibles en bas à droite. Hors saison, la une montre les photos et vidéos de l'édition passée plutôt qu'un écran vide. | Le logo italique géant en surimpression. |
| 2 | [Dekmantel](https://www.dekmantelfestival.com/) | Festival, Amsterdam | Le hero est une vidéo brute du montage de la scène (échafaudages, chantier), avec un seul bloc d'info au centre (la date d'ouverture de la billetterie). Pour Hoppy : montrer les bénévoles qui installent, un seul message à la fois. Lenis repéré dans le code. | La couleur turquoise et la police ronde du bloc. |
| 3 | [Paaspop](https://www.paaspop.nl/) | Festival, Pays-Bas | Titre éditorial énorme en capitales, calé en bas à gauche sur une vidéo de nuit. Grille d'artistes en 4 colonnes **décalées en hauteur** (voir recette 9 de `motion-recettes.md`). GSAP et Lenis repérés dans le code. | Les cadres dorés, la palette violette, le côté fête foraine. |
| 4 | [Warp Records](https://warp.net/) | Label | Les métadonnées de catalogue (numéro, date de sortie, coordonnées) utilisées comme texture typographique. Pour Hoppy : « SESSION N° [numéro] · LOUVRES (95) · [jour date mois] » (valeurs tirées de `data/`) en petites capitales Reem Kufi. Bandeau d'infos défilant en pied de bloc (recette 5). | Le collage saturé et les aplats violets. |
| 5 | [Nuits sonores](https://www.nuits-sonores.com/) | Festival, Lyon | Les dates et la ville en typographie géante dans le hero (« 5–9 mai 2027 / Lyon, France / 24e édition ») : l'info principale devient le visuel. Bouton d'accessibilité et bascule clair/sombre visibles. | Les textures pixel et le vert fluo. |
| 6 | [Banlieues Bleues](https://www.banlieuesbleues.org/) | Festival jazz, Seine-Saint-Denis | Page d'entrée coupée en deux : le festival d'un côté, le lieu (La Dynamo) de l'autre. Pour Hoppy : « Le festival » / « Les Sessions ». Agenda compact : « mar 01 Déc », artistes séparés par « + », lieu en capitales. | Les aplats bleu et jaune. |
| 7 | [La Cigale](https://www.lacigale.fr/) | Salle de concert, Paris | Le panneau d'info prend la couleur du visuel de l'événement (recette 14). Dates multi-jours lisibles : « SAM. 19 DÉC. → DIM. 20 DÉC. ». Titres condensés en capitales. | Le logo rouge, les boutons noirs génériques. |
| 8 | [Le Trabendo](https://www.letrabendo.net/) | Salle de concert, Paris | Un bloc « Ce soir » en tête de page, puis « À venir ». Dates écrites « 16 ― décembre 2026 ». Logo empilé en bloc dans le coin. Rejoint les états temporels automatiques déjà en place sur Hoppy. | L'écran d'intro en aplats de couleur avant le contenu. |
| 9 | [Le Guess Who?](https://leguesswho.com/) | Festival, Utrecht | Dates et ville écrites sous le logo, dans l'en-tête, sur toutes les pages. Bouton d'accessibilité permanent. | Le fond blanc ; le système de favoris (inutile pour une soirée unique, préférer « Ajouter à l'agenda »). |
| 10 | [Primavera Sound](https://www.primaverasound.com/) | Festival, Barcelone | Photo de public en hero (un slam dans la foule) plutôt qu'une affiche ou un artiste posé. Petites étiquettes en capitales espacées pour les métadonnées (édition, ville). | Le carrousel à flèches, la police mono (Hoppy garde ses trois polices). |
| 11 | [Sónar](https://sonar.es/) | Festival, Barcelone | Date écrite avec des points, collée au logo : « 17.18.19 June 2027 ». Pour Hoppy : « JJ.JJ MOIS » sur le festival, depuis `data/`. | Le fond blanc, le carrousel du hero. |
| 12 | [Pitchfork Music Festival Paris](https://www.pitchforkmusicfestival.fr/) | Festival, Paris | Une rubrique éditoriale vivante (édito, playlists, sessions d'écoute) et une actu claire « Artistes annulés / remplacés ». Plage de dates avec flèche : « 02 → 08 ». | L'illustration explosive multicolore. |
| 13 | [Colors La Garriga](https://colorslagarriga.com/) | Club, Barcelone | **Anti-référence** : écran d'accueil en lasers néon WebGL. C'est exactement le rendu « généré » à éviter. GSAP + SplitText repérés dans le code, donc ce n'est pas l'outil le problème, c'est l'usage. | Tout le visuel. |

Hors liste : [Rock en Seine](https://www.rockenseine.com/) était en mode hors saison (logo seul sur dégradé violet, Lenis repéré) : rien à retenir ce jour-là. Pour en trouver d'autres : la catégorie musique d'Awwwards, https://www.awwwards.com/websites/music-sound/ (Paaspop, Le Borrel, labels...).

## Ce qui revient le plus souvent

1. **Une vraie photo ou vidéo de public ou de scène en hero**, pas l'affiche (Jazz à la Villette, Primavera, Paaspop, Dekmantel). Les affiches restent dans les pages d'événement.
2. **La date comme élément graphique** (Nuits sonores, Sónar, Le Guess Who?) : chez Hoppy, en Reem Kufi capitales, très grande, calculée depuis `data/`.
3. **Un état « Ce soir » / « À venir » / « Annulé »** lisible sans animation (Le Trabendo, Pitchfork).
4. **Un contrôle de pause** dès qu'une vidéo ou un bandeau bouge (Jazz à la Villette).
5. **Hors saison, on montre la dernière édition** au lieu d'un compte à rebours seul (Jazz à la Villette, Pitchfork).
