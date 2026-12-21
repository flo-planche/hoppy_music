// Découpe public/doodles/houblon-tshirt.svg en tracés pour l'animation « dessiné au marqueur » :
// pour chaque tracé, d, transformation, longueur du contour et centre (repère 952 x 1133).
// node scripts/trace-data.mjs -> src/brand/houblon-tshirt.json
import fs from 'fs';
import { getLength, getBoundingBox } from '@remotion/paths';
const svg = fs.readFileSync('public/doodles/houblon-tshirt.svg', 'utf8');
const attr = (tag, k) => (tag.match(new RegExp(`\\s${k}="([^"]*)"`)) || [])[1];
const stack = [{ x: 0, y: 0, s: 1 }];
const paths = [];
let depth = 0;
for (const m of svg.matchAll(/<\/svg>|<svg[^>]*>|<path[^>]*>/g)) {
  const tag = m[0];
  if (tag === '</svg>') { stack.pop(); continue; }
  if (tag.startsWith('<svg')) {
    if (depth++ === 0) continue; // racine
    const p = stack[stack.length - 1];
    const vb = (attr(tag, 'viewBox') || '').split(/\s+/).map(Number);
    const s = vb.length === 4 ? +attr(tag, 'width') / vb[2] : 1;
    stack.push({ x: p.x + p.s * +attr(tag, 'x'), y: p.y + p.s * +attr(tag, 'y'), s: p.s * s, hop: true });
    continue;
  }
  const d = attr(tag, 'd'); if (!d || attr(tag, 'fill') === 'none') continue;
  const t = stack[stack.length - 1];
  const b = getBoundingBox(d);
  paths.push({
    d, rule: attr(tag, 'fill-rule') || undefined,
    t: t.s === 1 && !t.x ? undefined : [+t.x.toFixed(2), +t.y.toFixed(2), +t.s.toFixed(4)],
    len: +(getLength(d) * t.s).toFixed(1),
    cx: +(t.x + t.s * (b.x1 + b.x2) / 2).toFixed(1), cy: +(t.y + t.s * (b.y1 + b.y2) / 2).toFixed(1),
    size: +(t.s * Math.max(b.x2 - b.x1, b.y2 - b.y1)).toFixed(1),
    hop: t.hop || undefined,
  });
}
fs.writeFileSync('src/brand/houblon-tshirt.json', JSON.stringify({ w: 952, h: 1133, paths }));
console.log(paths.length, 'tracés,', paths.filter(p => p.hop).length, 'pour le houblon central');
