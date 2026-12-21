// Rendu d'une composition en MP4 (boucle) et PNG (image fixe pour un post sans vidéo).
//
//   npm run render -- Boucle-story                       props par défaut
//   npm run render -- Boucle-story --props posts/agenda-2027.json
//   npm run render -- Boucle-story --still 90            seulement l'image n° 90 en PNG
//
// Fichiers écrits dans social/out/.
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, basename } from 'node:path';

const args = process.argv.slice(2);
const id = args[0];
if (!id) { console.error('Usage : npm run render -- <composition> [--props fichier.json] [--still n]'); process.exit(1); }
const opt = name => { const i = args.indexOf(name); return i > -1 ? args[i + 1] : undefined; };
const propsFile = opt('--props');
const still = opt('--still');
const inputProps = propsFile ? JSON.parse(readFileSync(propsFile, 'utf8')) : {};
const name = propsFile ? `${basename(propsFile, '.json')}-${id}` : id;

mkdirSync('out', { recursive: true });
const serveUrl = await bundle({ entryPoint: resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id, inputProps });

if (still !== undefined) {
  const output = `out/${name}-${still}.png`;
  await renderStill({ serveUrl, composition, inputProps, frame: Number(still), output, imageFormat: 'png' });
  console.log(output);
} else {
  const output = `out/${name}.mp4`;
  let last = -1;
  await renderMedia({
    serveUrl, composition, inputProps, codec: 'h264', crf: 18, pixelFormat: 'yuv420p', muted: true, outputLocation: output,
    onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; process.stdout.write(`${p * 10}% `); } },
  });
  await renderStill({ serveUrl, composition, inputProps, frame: 0, output: `out/${name}.png`, imageFormat: 'png' });
  console.log(`\n${output}\nout/${name}.png`);
}
