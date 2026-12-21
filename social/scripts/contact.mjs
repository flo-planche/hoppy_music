// Planche contact d'une liste de SVG : node social/scripts/contact.mjs out.jpg dir id1 id2 ...
import { createRequire } from 'module';
const require = createRequire(import.meta.url + '/../../../');
const sharp = require(process.cwd() + '/node_modules/sharp');
const [out, dir, ...ids] = process.argv.slice(2);
const C = 180, cols = 10;
const tiles = await Promise.all(ids.map(async (id, i) => {
  const png = await sharp(`${dir}/${id}.svg`, { density: 150 }).resize(C - 20, C - 34, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const label = Buffer.from(`<svg width="${C}" height="20"><text x="4" y="15" font-size="15" fill="#ff0" font-family="Arial">${id}</text></svg>`);
  return [{ input: png, left: (i % cols) * C + 10, top: Math.floor(i / cols) * C + 24 }, { input: label, left: (i % cols) * C, top: Math.floor(i / cols) * C }];
}));
await sharp({ create: { width: cols * C, height: Math.ceil(ids.length / cols) * C, channels: 3, background: '#2a2a2a' } }).composite(tiles.flat()).jpeg({ quality: 80 }).toFile(out);
console.log(out);
