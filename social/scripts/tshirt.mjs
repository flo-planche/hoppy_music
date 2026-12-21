// Houblon du t-shirt (Figma « Group 48 ») : retire l'image centrale générée par IA
// et la remplace par le houblon au trait m665, à la même épaisseur que le reste du dessin.
// node scripts/tshirt.mjs out/frames/tee-raw.svg -> public/doodles/houblon-tshirt.svg
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const sharp = createRequire(path.resolve('../package.json'))('sharp');
const BOX = { x: 296.3, y: 99.3, w: 324.4, h: 324.4 }; // emplacement de l'image dans le groupe Figma
let svg = fs.readFileSync(process.argv[2], 'utf8');
svg = svg.replace(/<rect[^>]*fill="url\(#pattern0_406_26\)"[^>]*\/>/g, '')
  .replace(/<pattern[\s\S]*?<\/pattern>/g, '').replace(/<image[\s\S]*?\/>/g, '');
const thick = async buf => {
  const { data, info } = await sharp(buf, { density: 72 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, ink = (x, y) => x >= 0 && y >= 0 && x < W && y < H && data[(y * W + x) * 4 + 3] > 127;
  let A = 0, P = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink(x, y)) { A++; if (!ink(x + 1, y) || !ink(x - 1, y) || !ink(x, y + 1) || !ink(x, y - 1)) P++; }
  return 2 * A / P;
};
const T = await thick(Buffer.from(svg));
const lib = JSON.parse(fs.readFileSync('src/brand/doodle-lib.json', 'utf8'));
const hop = lib.big.find(b => b.id === 'm665');
const size = Math.min(BOX.h * 0.86, T / hop.sw); // taille qui donne le même trait
const inner = fs.readFileSync('public/doodles/lib/m665.svg', 'utf8');
const vb = inner.match(/viewBox="([^"]+)"/)[1];
const body = inner.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const h = size, w = size * hop.w / hop.h;
const x = BOX.x + (BOX.w - w) / 2, y = BOX.y + (BOX.h - h) / 2;
svg = svg.replace(/<\/svg>\s*$/, `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="${vb}">${body}</svg></svg>`);
fs.writeFileSync('public/doodles/houblon-tshirt.svg', svg);
console.log('trait du t-shirt', T.toFixed(1), 'px ; houblon', w.toFixed(0) + 'x' + h.toFixed(0), 'trait', (hop.sw * size).toFixed(1));
