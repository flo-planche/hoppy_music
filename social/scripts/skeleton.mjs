// Chemin du marqueur pour chaque tracé du houblon : on rastérise la forme, on l'amincit jusqu'à
// sa ligne centrale (Zhang-Suen), puis on suit cette ligne en traits ordonnés comme à la main
// (on commence en haut à gauche, on enchaîne avec le trait le plus proche).
// node scripts/skeleton.mjs -> ajoute « strokes » à src/brand/houblon-tshirt.json
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const sharp = createRequire(path.resolve('../package.json'))('sharp');
const file = 'src/brand/houblon-tshirt.json';
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const K = 1.4; // pixels par unité du dessin (trait ~16 px)
const PAD = 6;

function thin(g, W, H) {
  const at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? g[y * W + x] : 0);
  let changed = true;
  while (changed) {
    changed = false;
    for (const step of [0, 1]) {
      const del = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!g[y * W + x]) continue;
        const n = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
        const B = n.reduce((a, b) => a + b, 0);
        if (B < 2 || B > 6) continue;
        let A = 0; for (let i = 0; i < 8; i++) if (!n[i] && n[(i + 1) % 8]) A++;
        if (A !== 1) continue;
        if (step === 0 ? (n[0] * n[2] * n[4] || n[2] * n[4] * n[6]) : (n[0] * n[2] * n[6] || n[0] * n[4] * n[6])) continue;
        del.push(y * W + x);
      }
      if (del.length) { changed = true; for (const k of del) g[k] = 0; }
    }
  }
}
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
function trace(g, W, H) {
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x];
  const deg = (x, y) => N8.filter(([dx, dy]) => on(x + dx, y + dy)).length;
  const seen = new Uint8Array(W * H), lines = [];
  const walk = (x, y) => {
    const pts = [[x, y]]; seen[y * W + x] = 1; let dir = null;
    for (;;) {
      let best = null, bs = -9;
      for (const [dx, dy] of N8) {
        const X = x + dx, Y = y + dy;
        if (!on(X, Y) || seen[Y * W + X]) continue;
        const s = dir ? (dx * dir[0] + dy * dir[1]) / Math.hypot(dx, dy) : 0;
        if (s > bs) { bs = s; best = [X, Y, dx, dy]; }
      }
      if (!best) break;
      [x, y] = best; dir = [best[2], best[3]]; seen[y * W + x] = 1; pts.push([x, y]);
    }
    return pts;
  };
  for (const wantEnd of [true, false]) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!on(x, y) || seen[y * W + x]) continue;
    if (wantEnd && deg(x, y) !== 1) continue;
    const l = walk(x, y); if (l.length >= 3) lines.push(l);
  }
  return lines;
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]]; let md = 0, mi = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L;
    if (d > md) { md = d; mi = i; }
  }
  return md > eps ? [...rdp(pts.slice(0, mi + 1), eps).slice(0, -1), ...rdp(pts.slice(mi), eps)] : [a, b];
}
const plen = l => l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);

let total = 0;
for (const p of data.paths) {
  const s = p.t ? p.t[2] : 1, ox = p.t ? p.t[0] : 0, oy = p.t ? p.t[1] : 0;
  const half = p.size / 2 + PAD;
  const x0 = p.cx - half, y0 = p.cy - half, side = Math.ceil(2 * half * K);
  const tr = `translate(${-x0} ${-y0}) translate(${ox} ${oy}) scale(${s})`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${2 * half} ${2 * half}"><path transform="${tr}" d="${p.d}" fill="#fff" ${p.rule ? `fill-rule="${p.rule}"` : ''}/></svg>`;
  const { data: px, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, g = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  thin(g, W, H);
  let lines = trace(g, W, H).map(l => rdp(l, 0.7)).filter(l => plen(l) > 2.5);
  // ordre « à la main » : départ en haut à gauche, puis le trait le plus proche
  const ordered = [];
  let cur = null;
  while (lines.length) {
    let bi = 0, rev = false, bd = Infinity;
    lines.forEach((l, i) => {
      const a = l[0], b = l[l.length - 1];
      const da = cur ? Math.hypot(a[0] - cur[0], a[1] - cur[1]) : a[1] * 2 + a[0];
      const db = cur ? Math.hypot(b[0] - cur[0], b[1] - cur[1]) : b[1] * 2 + b[0];
      if (da < bd) { bd = da; bi = i; rev = false; }
      if (db < bd) { bd = db; bi = i; rev = true; }
    });
    const l = lines.splice(bi, 1)[0]; if (rev) l.reverse();
    ordered.push(l); cur = l[l.length - 1];
  }
  p.strokes = ordered.map(l => l.flatMap(([x, y]) => [+(x0 + x / K).toFixed(1), +(y0 + y / K).toFixed(1)]));
  p.slen = +ordered.reduce((s2, l) => s2 + plen(l) / K, 0).toFixed(1);
  total += p.slen;
}
fs.writeFileSync(file, JSON.stringify(data));
console.log('longueur totale au marqueur', Math.round(total), 'unités ;', data.paths.reduce((s, p) => s + p.strokes.length, 0), 'traits');
