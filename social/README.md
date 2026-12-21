# Générateur de visuels réseaux sociaux

Remotion (React) : chaque visuel est un modèle rempli avec les données du site, rendu en MP4 (boucle) et PNG.

```
cd social
npm install
npm run studio                                   aperçu, réglages en direct
npm run render -- Agenda2027-story               MP4 + PNG dans out/
npm run render -- Agenda2027-story --still 150   une seule image
```

## Ce qu'il y a dedans

- `src/brand/` : couleurs, polices, formats et zones sûres, bibliothèque de dessins.
- `src/components/` : fond vidéo bouclé (`Background`), filtre Figma (`Filtre`), grain, dessins animés (`Doodle`, `DoodleField`), agenda (`AgendaText`), repères de zones sûres.
- `src/compositions/Boucle.tsx` : la boucle infinie (fond + filtre + texte fixe + dessins qui bougent).
- `src/data/agenda.ts` : l'agenda est lu dans `../data/events.json`.
- `public/doodles/lib/` : dessins au marqueur exportés du Figma. `public/textures/` : textures du filtre.
- `public/videos/` : vidéos sources, hors Git.

## Préparer une vidéo

Sans le son, découpée, avec images intermédiaires pour un ralenti fluide (`rate` 0,33 → 91 images/s) :

```
node -e "console.log(require('ffmpeg-static'))"     chemin de ffmpeg
<ffmpeg> -ss 1.4 -i source.mp4 -an -vf "minterpolate=fps=91:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1" -c:v libx264 -crf 16 -pix_fmt yuv420p public/videos/nom-slow.mp4
```

Licence Remotion : gratuite pour une association (Free License).
