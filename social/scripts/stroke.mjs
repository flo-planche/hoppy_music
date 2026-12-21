// Mesure l'épaisseur du trait de chaque dessin (rapport à sa plus grande dimension) : sw = 2·encre / contour.
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const sharp = createRequire(path.resolve('../package.json'))('sharp');
const lib = JSON.parse(fs.readFileSync('src/brand/doodle-lib.json', 'utf8'));
const S = 400;
for (const m of [...lib.big, ...lib.mid, ...lib.small]) {
  const s = S / Math.max(m.w, m.h);
  const { data, info } = await sharp(`public/doodles/lib/${m.id}.svg`, { density: 72 * s }).resize(Math.round(m.w * s), Math.round(m.h * s)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, ink = (x, y) => x >= 0 && y >= 0 && x < W && y < H && data[(y * W + x) * 4 + 3] > 127;
  let A = 0, P = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink(x, y)) { A++; if (!ink(x + 1, y) || !ink(x - 1, y) || !ink(x, y + 1) || !ink(x, y - 1)) P++; }
  m.sw = +((2 * A / P) / S).toFixed(4); // épaisseur pour une taille de 1 px
}
fs.writeFileSync('src/brand/doodle-lib.json', JSON.stringify(lib, null, 1));
const show = arr => arr.map(m => `${m.id}:${(m.sw * 200).toFixed(1)}`).join(' ');
console.log('épaisseur à 200 px — grands :', show(lib.big)); console.log('liaisons à 40 px x5 :', show(lib.small));
