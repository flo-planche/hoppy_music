import React, { useMemo } from 'react';
import { Easing, useCurrentFrame, useVideoConfig } from 'remotion';
import data from '../brand/houblon-tshirt.json';
import { useBoilFilter } from './Boil';

/**
 * Le houblon du t-shirt qui se dessine au marqueur. Chaque tracé est révélé le long de son contour
 * (masque en pointillé animé), jamais tourné ni agrandi.
 *  - centre : le petit houblon d'abord, puis les dessins en onde vers le bord ;
 *  - main : une seule main qui dessine, de haut en bas, ligne après ligne ;
 *  - silhouette : le bord du houblon d'abord, puis l'intérieur, le petit houblon et ses rayons en dernier.
 */
export type TraceStyle = 'centre' | 'main' | 'silhouette';

type P = (typeof data.paths)[number];
const HOP = { x: 460, y: 265 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rand = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
const durOf = (p: P, k = 1) => clamp((0.3 + p.len / 900) * k, 0.3, 1.6);
const isRay = (p: P) => !p.hop && p.size < 60 && Math.hypot(p.cx - HOP.x, p.cy - HOP.y) < 200;

/** Départ et durée (en secondes) de chaque tracé, selon le style. */
export function timing(style: TraceStyle): { start: number; dur: number }[] {
  const ps = data.paths;
  if (style === 'centre') {
    const max = Math.max(...ps.map(p => Math.hypot(p.cx - HOP.x, p.cy - HOP.y)));
    let k = 0;
    return ps.map((p, i) => p.hop
      ? { start: 0.1 + 0.07 * k++, dur: 1.0 }
      : { start: 1.1 + (Math.hypot(p.cx - HOP.x, p.cy - HOP.y) / max) * 4.2 + rand(i) * 0.3, dur: durOf(p) });
  }
  if (style === 'main') {
    const order = ps.map((p, i) => ({ p, i, band: Math.floor(p.cy / 130) }))
      .sort((a, b) => a.band - b.band || (a.band % 2 ? b.p.cx - a.p.cx : a.p.cx - b.p.cx));
    const total = ps.reduce((s, p) => s + Math.max(p.len, 40), 0);
    const out: { start: number; dur: number }[] = [];
    let cum = 0;
    for (const { p, i } of order) { out[i] = { start: 0.2 + (cum / total) * 5.6, dur: clamp(p.len / 650, 0.25, 1.3) }; cum += Math.max(p.len, 40); }
    return out;
  }
  // silhouette
  const C = { x: data.w / 2, y: data.h / 2 };
  let k = 0;
  return ps.map((p, i) => {
    if (p.hop) return { start: 5.0 + 0.07 * k++, dur: 0.9 };
    if (isRay(p)) return { start: 5.9 + ((Math.atan2(p.cy - HOP.y, p.cx - HOP.x) + Math.PI) / (2 * Math.PI)) * 0.6, dur: 0.3 };
    const r = Math.hypot((p.cx - C.x) / C.x, (p.cy - C.y) / C.y);
    if (r > 0.68) {
      const a = (Math.atan2(p.cx - C.x, -(p.cy - C.y)) + 2 * Math.PI) % (2 * Math.PI); // depuis le haut, sens horaire
      return { start: 0.2 + (a / (2 * Math.PI)) * 2.6, dur: durOf(p, 0.9) };
    }
    return { start: 2.9 + ((0.68 - r) / 0.68) * 1.9 + rand(i) * 0.25, dur: durOf(p) };
  });
}

const ease = Easing.bezier(0.45, 0, 0.25, 1);

export const HoublonTrace: React.FC<{ style: TraceStyle; left: number; top: number; height: number; erase?: boolean }> = ({ style, left, top, height, erase = true }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const T = useMemo(() => timing(style), [style]);
  const end = Math.max(...T.map(t => t.start + t.dur));
  const filter = useBoilFilter(3);
  // effacement en sens inverse sur la dernière seconde et demie, pour que la boucle reparte de zéro
  const outLen = 1.5, D = durationInFrames / fps;
  const t = frame / fps;
  const s = height / data.h;
  const Q = data.paths.map((_, i) => {
    let q = ease(clamp((t - T[i].start) / T[i].dur, 0, 1));
    if (erase && t > D - outLen) q = Math.min(q, 1 - clamp((t - (D - outLen) - ((end - T[i].start) / end) * (outLen - 0.4)) / 0.4, 0, 1));
    return q;
  });
  return (
    <svg width={data.w * s} height={height} viewBox={`0 0 ${data.w} ${data.h}`} style={{ position: 'absolute', left, top, filter, overflow: 'visible' }}>
      <defs>
        {data.paths.map((p, i) => {
          const q = Q[i];
          if (q <= 0 || q >= 1) return null;
          const sc = p.t ? p.t[2] : 1;
          return (
            <mask key={i} id={`ht-${i}`} maskUnits="userSpaceOnUse" x={-50} y={-50} width={data.w + 100} height={data.h + 100}>
              <path d={p.d} transform={p.t ? `translate(${p.t[0]} ${p.t[1]}) scale(${sc})` : undefined} pathLength={1} fill="none" stroke="#fff"
                strokeWidth={28 / sc} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - q} />
            </mask>
          );
        })}
      </defs>
      {data.paths.map((p, i) => {
        const q = Q[i];
        if (q <= 0) return null;
        return (
          <g key={i} mask={q < 1 ? `url(#ht-${i})` : undefined}>
            <path d={p.d} fillRule={p.rule as 'evenodd' | undefined} fill="#FBFCFB" transform={p.t ? `translate(${p.t[0]} ${p.t[1]}) scale(${p.t[2]})` : undefined} />
          </g>
        );
      })}
    </svg>
  );
};

/** Durée du tracé complet, en secondes. */
export const traceLength = (style: TraceStyle) => Math.max(...timing(style).map(t => t.start + t.dur));
