import React, { useMemo } from 'react';
import { Easing, useCurrentFrame, useVideoConfig } from 'remotion';
import data from '../brand/houblon-tshirt.json';
import { useBoilFilter } from './Boil';

/**
 * Le houblon du t-shirt qui se dessine au marqueur, élément par élément.
 * Chaque dessin suit sa ligne centrale (scripts/skeleton.mjs) trait après trait, comme une main ;
 * jamais tourné ni agrandi. Le petit houblon central se dessine en premier : tout part de lui.
 *  - centre : les dessins s'enchaînent du houblon vers le bord ;
 *  - main : de haut en bas, ligne après ligne ;
 *  - silhouette : le tour du houblon d'abord, puis l'intérieur.
 */
export type TraceStyle = 'centre' | 'main' | 'silhouette';

type P = (typeof data.paths)[number];
const HOP = { x: 460, y: 265 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = Easing.bezier(0.4, 0, 0.3, 1);
const PEN = 1.25; // largeur du masque, en traits de marqueur
const STROKE = 11.4;
const HOP_TIME = 2; // secondes pour dessiner le petit houblon

/** Ordre de passage des dessins : le houblon central toujours en premier. */
function order(style: TraceStyle): number[] {
  const hop = data.paths.map((p, i) => ({ p, i })).filter(({ p }) => p.hop).sort((a, b) => b.p.size - a.p.size).map(o => o.i);
  return [...hop, ...rest(style)];
}
function rest(style: TraceStyle): number[] {
  const ps = data.paths.map((p, i) => ({ p, i })).filter(({ p }) => !p.hop);
  if (style === 'main') return ps.sort((a, b) => Math.floor(a.p.cy / 130) - Math.floor(b.p.cy / 130) || (Math.floor(a.p.cy / 130) % 2 ? b.p.cx - a.p.cx : a.p.cx - b.p.cx)).map(o => o.i);
  if (style === 'silhouette') {
    const C = { x: data.w / 2, y: data.h / 2 };
    const r = (p: P) => Math.hypot((p.cx - C.x) / C.x, (p.cy - C.y) / C.y);
    const ang = (p: P) => (Math.atan2(p.cx - C.x, -(p.cy - C.y)) + 2 * Math.PI) % (2 * Math.PI);
    return ps.sort((a, b) => {
      const oa = r(a.p) > 0.68, ob = r(b.p) > 0.68;
      if (oa !== ob) return oa ? -1 : 1;
      return oa ? ang(a.p) - ang(b.p) : r(b.p) - r(a.p);
    }).map(o => o.i);
  }
  return ps.sort((a, b) => Math.hypot(a.p.cx - HOP.x, a.p.cy - HOP.y) - Math.hypot(b.p.cx - HOP.x, b.p.cy - HOP.y)).map(o => o.i);
}

/**
 * Départ et durée de chaque dessin : vitesse de marqueur constante, un dessin commence quand le
 * précédent est à moitié fait (deux ou trois mains au plus), le tout ramené à `drawTime` secondes.
 */
export function timing(style: TraceStyle, drawTime: number, from = 0.3) {
  const seq = order(style);
  const out: { start: number; dur: number }[] = [];
  // 1. le petit houblon : ses écailles d'abord (le plus long trait), puis les détails, sur HOP_TIME secondes
  const hop = seq.filter(i => data.paths[i].hop);
  const hopLen = hop.reduce((s2, i) => s2 + Math.max(data.paths[i].slen, 30), 0);
  let t = from;
  for (const i of hop) { const dur = HOP_TIME * Math.max(data.paths[i].slen, 30) / hopLen; out[i] = { start: t, dur }; t += dur; }
  // 2. le reste : vitesse constante, un dessin commence quand le précédent est à moitié fait
  const rest = seq.filter(i => !data.paths[i].hop);
  const raw: { start: number; dur: number }[] = [];
  let u = 0;
  for (const i of rest) { const dur = Math.max(0.22, data.paths[i].slen / 900); raw[i] = { start: u, dur }; u += dur * 0.5 + 0.02; }
  const end = Math.max(...rest.map(i => raw[i].start + raw[i].dur));
  const k = Math.max(0.1, drawTime - HOP_TIME) / end;
  for (const i of rest) out[i] = { start: t + 0.15 + raw[i].start * k, dur: raw[i].dur * k };
  return out;
}

/** Longueurs cumulées des traits d'un dessin, pour avancer trait par trait. */
const strokeLens = (p: P) => p.strokes.map(s => { let L = 0; for (let j = 2; j < s.length; j += 2) L += Math.hypot(s[j] - s[j - 2], s[j + 1] - s[j - 1]); return L; });

export const HoublonTrace: React.FC<{ style: TraceStyle; left: number; top: number; height: number; drawTime?: number; eraseTime?: number }> = ({ style, left, top, height, drawTime: dt, eraseTime = 1.5 }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const drawTime = dt ?? Math.min(11, (durationInFrames / fps) * 0.55);
  const T = useMemo(() => timing(style, drawTime), [style, drawTime]);
  const lens = useMemo(() => data.paths.map(strokeLens), []);
  const filter = useBoilFilter(3);
  const t = frame / fps;
  const last = (durationInFrames - 1) / fps; // la dernière image doit être vide pour reboucler
  const eraseFrom = last - eraseTime;
  const s = height / data.h;
  // progression 0..1 de chaque dessin ; effacement rapide en sens inverse à la fin
  const Q = data.paths.map((_, i) => {
    const q = ease(clamp((t - T[i].start) / T[i].dur, 0, 1));
    if (t <= eraseFrom) return q;
    const rank = (T[i].start - 0.3) / drawTime; // 0 = premier dessiné, 1 = dernier
    const off = eraseFrom + (1 - rank) * (eraseTime * 0.7);
    return Math.min(q, 1 - clamp((t - off) / (eraseTime * 0.3), 0, 1));
  });
  const tf = (p: P) => (p.t ? `translate(${p.t[0]} ${p.t[1]}) scale(${p.t[2]})` : undefined);
  return (
    <svg width={data.w * s} height={height} viewBox={`0 0 ${data.w} ${data.h}`} style={{ position: 'absolute', left, top, filter, overflow: 'visible' }}>
      <defs>
        {data.paths.map((p, i) => {
          const q = Q[i];
          if (q <= 0 || q >= 1) return null;
          const L = lens[i], total = L.reduce((a, b) => a + b, 0) || 1;
          let left = q * total;
          return (
            <mask key={i} id={`ht-${i}`} maskUnits="userSpaceOnUse" x={-50} y={-50} width={data.w + 100} height={data.h + 100}>
              {p.strokes.map((st, j) => {
                const part = clamp(left / (L[j] || 1), 0, 1);
                left -= L[j];
                if (part <= 0) return null;
                const d = 'M' + st.reduce<string[]>((a, v, k) => (k % 2 ? a : [...a, `${v} ${st[k + 1]}`]), []).join(' L');
                return <path key={j} d={d} pathLength={1} fill="none" stroke="#fff" strokeWidth={STROKE * PEN * 2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - part} />;
              })}
            </mask>
          );
        })}
      </defs>
      {data.paths.map((p, i) => {
        const q = Q[i];
        if (q <= 0) return null;
        return (
          <g key={i} mask={q < 1 ? `url(#ht-${i})` : undefined}>
            <path d={p.d} fillRule={p.rule as 'evenodd' | undefined} fill="#FBFCFB" transform={tf(p)} />
          </g>
        );
      })}
    </svg>
  );
};
