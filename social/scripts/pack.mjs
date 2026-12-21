// Composition des dessins hors du rendu vidéo : node scripts/pack.mjs layouts/<nom>.json
// Place les dessins de la bibliothèque Figma dans les zones prévues, sans chevauchement (forme réelle
// du trait, pas le rectangle), sans coupe au bord, une seule fois chaque famille. Sortie : src/layouts/<nom>.json
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(path.resolve('../package.json'));
const sharp = require('sharp');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const lib = JSON.parse(fs.readFileSync('src/brand/doodle-lib.json', 'utf8'));
const { W, H } = cfg, C = 4, GW = Math.ceil(W / C), GH = Math.ceil(H / C);

let seed = cfg.seed ?? 1;
const r = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// zones de texte mesurées sur un rendu « texte seul » : un rectangle par ligne
if (cfg.keepoutPng) {
  const { data, info } = await sharp(cfg.keepoutPng).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let band = null;
  for (let y = 0; y <= info.height; y++) {
    let x0 = 1e9, x1 = -1;
    if (y < info.height) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; x1 = x; }
    if (x1 >= 0) { if (!band) band = { y0: y, x0, x1, last: y }; band.x0 = Math.min(band.x0, x0); band.x1 = Math.max(band.x1, x1); band.last = y; }
    else if (band && y - band.last > 6) { cfg.keepout.push({ x: band.x0, y: band.y0, w: band.x1 - band.x0, h: band.last - band.y0 }); band = null; }
  }
}
// zones autorisées : union des rectangles, moins les zones de texte (élargies de cfg.textGap)
const allowed = new Uint8Array(GW * GH);
for (const z of cfg.regions) for (let y = Math.ceil(z.y / C); y < Math.floor((z.y + z.h) / C); y++) for (let x = Math.ceil(z.x / C); x < Math.floor((z.x + z.w) / C); x++) allowed[y * GW + x] = 1;
const tg = cfg.textGap ?? 40;
for (const k of cfg.keepout) for (let y = Math.floor((k.y - tg) / C); y < Math.ceil((k.y + k.h + tg) / C); y++) for (let x = Math.floor((k.x - tg) / C); x < Math.ceil((k.x + k.w + tg) / C); x++) if (x >= 0 && y >= 0 && x < GW && y < GH) allowed[y * GW + x] = 0;
const blocked = new Uint8Array(GW * GH);

async function mask(id, size, rot) {
  const m = [...lib.big, ...lib.mid, ...lib.small].find(x => x.id === id);
  const s = size / Math.max(m.w, m.h), w = Math.round(m.w * s), h = Math.round(m.h * s);
  const { data, info } = await sharp(`public/doodles/lib/${id}.svg`, { density: 72 * s * 1.2 }).resize(w, h).rotate(rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const mw = Math.ceil(info.width / C), mh = Math.ceil(info.height / C), cells = [];
  const seen = new Uint8Array(mw * mh);
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 60) { const k = Math.floor(y / C) * mw + Math.floor(x / C); if (!seen[k]) { seen[k] = 1; cells.push(k); } }
  return { id, w, h, rot, mw, mh, cells: cells.map(k => [k % mw, Math.floor(k / mw)]) };
}

const placed = [];
function fits(mk, gx, gy) {
  for (const [x, y] of mk.cells) { const X = gx + x, Y = gy + y; if (X < 0 || Y < 0 || X >= GW || Y >= GH) return false; const k = Y * GW + X; if (!allowed[k] || blocked[k]) return false; }
  return true;
}
function contact(mk, gx, gy, d) {
  let n = 0;
  for (const [x, y] of mk.cells) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const X = gx + x + dx, Y = gy + y + dy; if (X < 0 || Y < 0 || X >= GW || Y >= GH || blocked[Y * GW + X] || !allowed[Y * GW + X]) n++; }
  return n / mk.cells.length;
}
function mark(mk, gx, gy, gap) {
  const g = Math.ceil(gap / C);
  for (const [x, y] of mk.cells) for (let dy = -g; dy <= g; dy++) for (let dx = -g; dx <= g; dx++) { if (dx * dx + dy * dy > g * g) continue; const X = gx + x + dx, Y = gy + y + dy; if (X >= 0 && Y >= 0 && X < GW && Y < GH) blocked[Y * GW + X] = 1; }
}
async function place(id, sizes, rotAmp, gap, kind, tries = 1500, spread = false) {
  for (const size of sizes) {
    const mk = await mask(id, size, (r() - 0.5) * 2 * rotAmp);
    let best = null;
    for (let t = 0; t < tries; t++) {
      const gx = Math.floor(r() * (GW - mk.mw)), gy = Math.floor(r() * (GH - mk.mh));
      if (!fits(mk, gx, gy)) continue;
      const score = spread || cfg.mode === 'airy'
        ? Math.min(...placed.filter(p => !spread || p.kind === 'grand').map(p => Math.hypot(p.cx - (gx + mk.mw / 2) * C, p.cy - (gy + mk.mh / 2) * C)), 1e4)
        : contact(mk, gx, gy, Math.ceil((gap + 10) / C)) + r() * 0.05;
      if (!best || score > best.score) best = { gx, gy, score };
      if (!spread && cfg.mode !== 'airy' && score > 0.6) break;
    }
    if (best) {
      mark(mk, best.gx, best.gy, gap);
      placed.push({ id, kind, cx: Math.round((best.gx + mk.mw / 2) * C), cy: Math.round((best.gy + mk.mh / 2) * C), w: mk.w, h: mk.h, rot: +mk.rot.toFixed(1) });
      return true;
    }
  }
  return false;
}

// 1. grands motifs : thèmes demandés d'abord, une seule variante par famille
const fams = [...new Set(lib.big.map(b => b.fam))];
const themed = shuffle([...new Set(cfg.themes.flatMap(t => lib.themes[t]))].filter(f => !(cfg.excludeFamilies || []).includes(f)));
const order = [...themed, ...shuffle(fams.filter(f => !themed.includes(f) && !(cfg.excludeFamilies || []).includes(f)))];
let nBig = 0;
for (const f of order) {
  if (nBig >= cfg.big.max) break;
  const variants = shuffle(lib.big.filter(b => b.fam === f));
  const [a, b] = cfg.big.size, s = a + r() * (b - a);
  if (await place(variants[0].id, [s, s * 0.85, s * 0.72], cfg.big.rot ?? 8, cfg.big.gap, 'grand', 2500, true)) nBig++;
}
// 2. objets moyens (boule à facettes, ticket…)
for (const m of shuffle(lib.mid).slice(0, cfg.mid?.max ?? 0)) { const [a, b] = cfg.mid.size; await place(m.id, [a + r() * (b - a), a * 0.8], 12, cfg.mid.gap, 'objet'); }
// 3. liaisons : cœurs, étoiles, notes, traits, de la plus grande à la plus petite, chaque motif deux fois au plus
const uses = {};
const steps = cfg.links.sizes; // ex. [[70,90],[50,70],[34,48]]
let nLinks = 0;
for (const [a, b] of steps) {
  let fails = 0;
  while (fails < (cfg.links.patience ?? 40) && nLinks < (cfg.links.max ?? 999)) {
    const pool = lib.small.filter(s => (uses[s.id] || 0) < (cfg.links.maxUses ?? 2) && (cfg.links.kinds || ['coeur', 'etoile', 'eclat', 'note', 'trait']).includes(s.kind));
    if (!pool.length) break;
    const m = pool[Math.floor(r() * pool.length)];
    if (await place(m.id, [a + r() * (b - a)], 25, cfg.links.gap, m.kind, 600)) { uses[m.id] = (uses[m.id] || 0) + 1; nLinks++; fails = 0; } else fails++;
  }
}
fs.writeFileSync(`public/layouts/${cfg.name}.json`, JSON.stringify({ name: cfg.name, items: placed }, null, 0));
console.log(cfg.name, 'grands', nBig, 'total', placed.length, 'zones texte', cfg.keepout.length);
