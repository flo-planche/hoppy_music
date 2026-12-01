---
name: anti-ia
description: À charger avant d'écrire ou de relire tout texte, visuel ou composant du site Hoppy Music. Règles pour qu'aucun contenu ne ressemble à de l'IA : textes français naturels (voix d'une asso de bénévoles), photos réelles uniquement, design non générique. S'applique aux pages, alt, meta descriptions, JSON-LD description, llms.txt, docs publiques.
---

# Anti-IA — Hoppy Music

Le client ne veut **rien** qui sente l'IA : ni texte, ni image, ni mise en page. Le site doit avoir l'air fait par une bande de bénévoles de Louvres qui aiment la musique et la bière artisanale, avec un vrai graphiste.

## 1. Images

- Uniquement des photos réelles des éditions (`public/assets/images/events/**`, `public/assets/images/team/**`, manifeste `data/photos.json`) et les visuels officiels (logo, symbole houblon, affiches).
- Jamais d'image générée, d'illustration de banque d'images, d'avatar fictif, de « mockup » ou de faux visage.
- Les photos priment sur les affiches : hero, cartes et partages sociaux montrent des gens (artistes, public, bénévoles). L'affiche est secondaire.
- Alt : décrire ce qu'on voit, simplement. « Le Plat Band sur scène, Session Jazz » plutôt que « Une performance musicale vibrante et captivante ».
- Pas de vidéo ou d'audio générés.

## 2. Textes (français)

Référence de voix : le texte de l'association (`../docs/Culture Louvres et Alentous/texte asso.txt`) et les textes d'origine de `index.html` (« Passez quand vous voulez, restez autant que vous voulez ! », « Venez pour la musique ou pour la bière, on ne juge pas »). Tutoiement collectif non, vouvoiement chaleureux oui, phrases courtes, un peu d'humour, concret.

Règles (adaptées du skill `humanizer`, à appliquer à chaque texte) :

1. **Pas de « ce n'est pas X, c'est Y »**, ni « plus qu'un festival, une expérience ». Dire la chose.
2. **Pas de phrase-chute** qui répète l'idée (« Une soirée inoubliable. », « Et ça, ça change tout. »).
3. **Pas de formules creuses** : « au cœur de », « véritable », « incontournable », « vibrant », « riche (programme riche) », « une expérience unique », « plonger dans », « magie », « pépite », « écrin », « vivez », « laissez-vous emporter », « n'attendez plus », « bien plus que ».
4. **Pas de triades automatiques** (« musique, partage et convivialité » partout). Trois éléments seulement s'il y en a vraiment trois.
5. **Pas d'annonce avant le propos** (« Découvrez… », « Plongeons… », « Voici tout ce qu'il faut savoir »). Exception : les libellés de bouton.
6. **Tirets longs (—) limités** : acceptés dans les libellés courts (badges, titres d'onglet), pas comme liant dans les phrases. Préférer virgule, deux-points, point.
7. **Pas d'emphase gonflée** : pas de « moment clé », « marque un tournant », « l'avenir s'annonce radieux ». Terminer sur le dernier fait concret.
8. **Pas de gras décoratif ni d'emoji décoratif** dans les paragraphes. Les emojis des listes d'infos existantes (📅 📍 🎟️) sont tolérés car ils viennent du site d'origine ; ne pas en ajouter ailleurs.
9. **Faits uniquement** : aucun chiffre de fréquentation, citation, témoignage, partenaire, prénom de bénévole ou horaire non fourni par l'association. Une info manquante s'écrit simplement (« la date sera publiée ici ») ou ne s'écrit pas.
10. **Varier la longueur des phrases.** Lire à voix haute : si ça sonne comme une plaquette d'agence, réécrire.
11. Pas de résidus de chat : « N'hésitez pas à… » au maximum une fois par page.

Contrôle final d'un texte : chercher « — », « véritable », « incontournable », « unique », « au cœur », « découvrez », « plongez », « n'est pas seulement ». Réécrire chaque occurrence qui n'est pas justifiée.

## 3. Design et motion

Les marqueurs visuels « générés par IA » à éviter :

- Dégradés violet/bleu génériques, glassmorphism partout, cartes à coins très arrondis identiques, icônes « sparkles », grilles de 3 cartes « features » avec icône + titre + phrase.
- Sections héros centrées avec sur-titre en capitales + gros titre + sous-titre + deux boutons, répétées sur chaque page.
- Animations uniformes (tout apparaît en fondu de bas en haut avec le même délai).
- Polices par défaut (Inter, system-ui) : on garde Reem Kufi, Quattrocento Sans et Permanent Marker (pour le mot « Session »).

À la place : mises en page éditoriales asymétriques, photos plein cadre et recadrages francs, typographie de titre très grande, grain/texture photo réel, rythme d'animation varié et lié au contenu (voir `docs/directives-ui-motion.md`).

## 4. Code et méta

- Les commentaires de code restent sobres et utiles ; pas de commentaires verbeux.
- `description` JSON-LD, meta descriptions et `llms.txt` suivent les mêmes règles de texte.
- Aucune mention « généré par IA » nulle part, aucun traceur ou widget de chatbot.
