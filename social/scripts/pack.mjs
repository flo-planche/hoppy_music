// Composition des dessins, calculée avant le rendu : node scripts/pack.mjs layouts/<nom>.json
//
// Règles (DA Figma) :
// - même marqueur partout : la taille de chaque dessin découle d'une épaisseur de trait commune (champ sw du catalogue) ;
// - placement selon la forme réelle du trait, jamais de chevauchement, rien de coupé ;
// - une famille de motif une seule fois dans tout le visuel ;
// - les grands motifs d'abord, serrés les uns contre les autres, puis les liaisons (cœurs, étoiles, notes, traits)
//   dans les vides, de la plus grande à la plus petite.
// Les zones sont des formes : rect, ellipse (rx, ry), anneau (circle avec inner). Sortie : public/layouts/<nom>.json
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const sharp = createRequire(path.resolve('../package.json'))('sharp');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const lib = JSON.parse(fs.readFileSync('src/brand/doodle-lib.json', 'utf8'));
const ALL = [...lib.big, ...lib.mid, ...lib.small];
const byId = Object.fromEntries(ALL.map(m => [m.id, m]));
const { W, H } = cfg, C = 3, GW = Math.ceil(W / C), GH = Math.ceil(H / C);

let seed = cfg.seed ?? 1;
const r = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const inShape = (z, x, y) => {
  if (z.type === 'ellipse') return ((x - z.cx) / z.rx) ** 2 + ((y - z.cy) / z.ry) ** 2 <= 1;
  if (z.type === 'circle') { const d = Math.hypot(x - z.cx, y - z.cy); return d <= z.r && d >= (z.inner || 0); }
  return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
};
// zones de texte mesurées sur un rendu « texte seul » (un rectangle par ligne, élargi de textGap)
cfg.keepout = cfg.keepout || [];
if (cfg.keepoutPng) {
  const { data, info } = await sharp(cfg.keepoutPng).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const g = cfg.textGap ?? 30; let band = null;
  for (let y = 0; y <= info.height; y++) {
    let x0 = 1e9, x1 = -1;
    if (y < info.height) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; x1 = x; }
    if (x1 >= 0) { if (!band) band = { y0: y, x0, x1, last: y }; band.x0 = Math.min(band.x0, x0); band.x1 = Math.max(band.x1, x1); band.last = y; }
    else if (band && y - band.last > 6) { cfg.keepout.push({ x: band.x0 - g, y: band.y0 - g, w: band.x1 - band.x0 + 2 * g, h: band.last - band.y0 + 2 * g }); band = null; }
  }
}
const blocked = new Uint8Array(GW * GH);
for (const k of cfg.keepout || []) for (let y = Math.floor(k.y / C); y < Math.ceil((k.y + k.h) / C); y++) for (let x = Math.floor(k.x / C); x < Math.ceil((k.x + k.w) / C); x++) if (x >= 0 && y >= 0 && x < GW && y < GH) blocked[y * GW + x] = 1;

async function mask(id, size, rot) {
  const m = byId[id];
  const s = size / Math.max(m.w, m.h), w = Math.round(m.w * s), h = Math.round(m.h * s);
  const { data, info } = await sharp(`public/doodles/lib/${id}.svg`, { density: Math.max(8, 72 * s * 1.2) }).resize(w, h).rotate(rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const mw = Math.ceil(info.width / C), mh = Math.ceil(info.height / C), seen = new Uint8Array(mw * mh), cells = [];
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 50) { const k = Math.floor(y / C) * mw + Math.floor(x / C); if (!seen[k]) { seen[k] = 1; cells.push([k % mw, Math.floor(k / mw)]); } }
  return { id, w, h, rot, mw, mh, cells };
}

const placed = [];
const usedFam = new Set(), usedLink = {};

async function runGroup(g) {
  const allowed = new Uint8Array(GW * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g.regions.some(z => inShape(z, x * C + C / 2, y * C + C / 2))) allowed[y * GW + x] = 1;
  const T = g.stroke;
  const fits = (mk, gx, gy) => { for (const [x, y] of mk.cells) { const X = gx + x, Y = gy + y; if (X < 0 || Y < 0 || X >= GW || Y >= GH) return false; const k = Y * GW + X; if (!allowed[k] || blocked[k]) return false; } return true; };
  // contact : part du contour qui touche un voisin ou le bord de la forme -> composition serrée
  const contact = (mk, gx, gy, d, edge = 1) => { let n = 0; for (const [x, y] of mk.cells) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const X = gx + x + dx, Y = gy + y + dy; if (X < 0 || Y < 0 || X >= GW || Y >= GH || !allowed[Y * GW + X]) n += edge; else if (blocked[Y * GW + X]) n++; } return n / mk.cells.length; };
  const mark = (mk, gx, gy, gap) => { const q = Math.ceil(gap / C); for (const [x, y] of mk.cells) for (let dy = -q; dy <= q; dy++) for (let dx = -q; dx <= q; dx++) { if (dx * dx + dy * dy > q * q) continue; const X = gx + x + dx, Y = gy + y + dy; if (X >= 0 && Y >= 0 && X < GW && Y < GH) blocked[Y * GW + X] = 1; } };

  async function place(id, size, rotAmp, gap, kind, tries, spread) {
    for (const k of [1, 0.9, 0.8]) {
      const mk = await mask(id, size * k, (r() - 0.5) * 2 * rotAmp);
      let best = null;
      for (let t = 0; t < tries; t++) {
        const gx = Math.floor(r() * (GW - mk.mw)), gy = Math.floor(r() * (GH - mk.mh));
        if (!fits(mk, gx, gy)) continue;
        const cx = (gx + mk.mw / 2) * C, cy = (gy + mk.mh / 2) * C;
        const score = spread
          ? Math.min(1e4, ...placed.filter(p => p.group === g.name && p.kind === 'grand').map(p => Math.hypot(p.cx - cx, p.cy - cy)))
          : contact(mk, gx, gy, Math.ceil((gap + 6) / C), kind === 'grand' ? 2 : 1) + r() * 0.04;
        if (!best || score > best.score) best = { gx, gy, score };
        if (!spread && kind !== 'grand' && score > 0.7) break;
      }
      if (best) {
        mark(mk, best.gx, best.gy, gap);
        placed.push({ id, kind, group: g.name, cx: Math.round((best.gx + mk.mw / 2) * C), cy: Math.round((best.gy + mk.mh / 2) * C), w: mk.w, h: mk.h, rot: +mk.rot.toFixed(1) });
        return true;
      }
    }
    return false;
  }
  const sizeAt = (m, [a, b]) => { const s = (T / m.sw) * (0.94 + r() * 0.12); return s >= a * 0.85 && s <= b * 1.15 ? Math.min(b, Math.max(a, s)) : 0; };

  // 1. grands motifs : familles imposées (dans l'ordre), puis familles des thèmes
  // motifs imposés par identifiant (m000…) : taille bornée à la plage, même si le trait s'écarte un peu
  for (const id of (g.motifs || [])) { const m = byId[id]; if (usedFam.has(m.fam)) continue; const s = Math.min(g.big.size[1], Math.max(g.big.size[0], T / m.sw)); if (await place(id, s, g.big.rot ?? 8, g.big.gap, 'grand', 3000, false)) usedFam.add(m.fam); }
  const forced = (g.families || []).filter(f => !usedFam.has(f));
  const themed = shuffle([...new Set((g.themes || []).flatMap(t => lib.themes[t]))]).filter(f => !usedFam.has(f) && !forced.includes(f) && !(cfg.exclude || []).includes(f));
  let n = 0;
  for (const f of [...forced, ...themed]) {
    if (n >= (g.big?.max ?? 0)) break;
    const variants = shuffle(lib.big.filter(b => b.fam === f)).map(m => [m, sizeAt(m, g.big.size)]).filter(([, s]) => s);
    for (const [m, s] of variants) {
      if (await place(m.id, s, g.big.rot ?? 8, g.big.gap, 'grand', 3000, g.big.spread)) { usedFam.add(f); n++; break; }
    }
  }
  // 2. objets moyens
  for (const m of shuffle(lib.mid).slice(0, g.mid?.max ?? 0)) { const s = sizeAt(m, g.mid.size); if (s) await place(m.id, s, 12, g.mid.gap, 'objet', 1500); }
  // 3. liaisons, par tailles décroissantes
  const kinds = g.links?.kinds || ['coeur', 'etoile', 'eclat', 'note', 'trait'];
  let nl = 0;
  for (const range of g.links?.sizes || []) {
    let fails = 0;
    while (fails < (g.links.patience ?? 60) && nl < (g.links.max ?? 999)) {
      // liaisons : le trait peut varier de ±40 % (une petite étoile au marqueur est un peu plus fine)
      const fitL = s => { const n = T / s.sw; return n >= range[0] / 1.4 && n <= range[1] * 1.4; };
      const sz = s => range[0] + r() * (range[1] - range[0]);
      const pool = lib.small.filter(s => kinds.includes(s.kind) && (usedLink[s.id] || 0) < (cfg.linkUses ?? 1) && fitL(s));
      if (!pool.length) break;
      const m = pool[Math.floor(r() * pool.length)];
      if (await place(m.id, sz(m) || range[0], 30, g.links.gap, m.kind, 700)) { usedLink[m.id] = (usedLink[m.id] || 0) + 1; nl++; fails = 0; } else fails++;
    }
  }
  console.log(`  ${g.name} : ${n} grands, ${nl} liaisons`);
}

for (const g of cfg.groups) await runGroup(g);
fs.writeFileSync(`public/layouts/${cfg.name}.json`, JSON.stringify({ name: cfg.name, items: placed }));
console.log(cfg.name, placed.length, 'dessins');
