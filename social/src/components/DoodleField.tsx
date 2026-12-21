import React, { useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { fontsReady } from '../brand/fonts';
import lib from '../brand/doodle-lib.json';
import { useBoilFilter } from './Boil';
import { wave } from './loop';

type Rect = { x: number; y: number; w: number; h: number };
type Motif = { id: string; w: number; h: number };
type Placed = Rect & { id: string; rot: number; motion: number; cycles: number; offset: number };

export interface DoodleFieldProps {
  seed?: number;
  /** Thèmes à privilégier pour les grands motifs (roller, jazz, biere, musique, festival). */
  themes?: string[];
  /** Taille des grands motifs, en px (côté le plus long). */
  big?: [number, number];
  small?: [number, number];
  /** Espace minimal entre deux dessins et autour du texte, en px. */
  gap?: number;
  /** Proportion de grands motifs pris dans les thèmes choisis (0..1). */
  themeShare?: number;
  opacity?: number;
}

/** Générateur pseudo-aléatoire déterministe : même graine, même composition à chaque image. */
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const overlap = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

function pack(W: number, H: number, keep: Rect[], p: Required<DoodleFieldProps>): Placed[] {
  const r = rng(p.seed);
  const placed: Placed[] = [];
  const themed = p.themes.flatMap(t => (lib.themes as Record<string, string[]>)[t] || []);
  const bigPool = lib.big as Motif[];
  const pick = (pool: Motif[]) => pool[Math.floor(r() * pool.length)];
  const tryPlace = (m: Motif, size: number) => {
    const s = size / Math.max(m.w, m.h);
    const w = m.w * s, h = m.h * s;
    // léger débord autorisé sur les bords, comme sur la planche Figma
    const x = -w * 0.25 + r() * (W - w * 0.5), y = -h * 0.25 + r() * (H - h * 0.5);
    const rect = { x, y, w, h };
    if (keep.some(k => overlap(rect, k, p.gap * 1.6))) return false;
    if (placed.some(q => overlap(rect, q, p.gap))) return false;
    placed.push({ ...rect, id: m.id, rot: (r() - 0.5) * 24, motion: Math.floor(r() * 4), cycles: 1 + Math.floor(r() * 3), offset: r() });
    return true;
  };
  for (let i = 0; i < 2500; i++) {
    const id = themed.length && r() < p.themeShare ? themed[Math.floor(r() * themed.length)] : null;
    const m = (id && bigPool.find(b => b.id === id)) || pick(bigPool);
    tryPlace(m, p.big[0] + r() * (p.big[1] - p.big[0]));
  }
  for (let i = 0; i < 5000; i++) tryPlace(pick(lib.small as Motif[]), p.small[0] + r() * (p.small[1] - p.small[0]));
  return placed;
}

const Item: React.FC<{ d: Placed }> = ({ d }) => {
  const frame = useCurrentFrame();
  const { durationInFrames: D } = useVideoConfig();
  const filter = useBoilFilter();
  const k = Math.max(d.w, d.h);
  let tx = 0, ty = 0, rot = d.rot, sc = 1;
  if (d.motion === 0) { ty = wave(frame, D, d.cycles, k * 0.03, d.offset); rot += wave(frame, D, d.cycles, 2, d.offset + 0.3); }
  if (d.motion === 1) rot += wave(frame, D, d.cycles, 6, d.offset);
  if (d.motion === 2) sc = 1 + Math.max(0, wave(frame, D, d.cycles * 2, 0.06, d.offset));
  if (d.motion === 3) { tx = wave(frame, D, d.cycles, k * 0.025, d.offset); ty = wave(frame, D, d.cycles, k * 0.025, d.offset + 0.25); }
  return (
    <Img
      src={staticFile(`doodles/lib/${d.id}.svg`)}
      style={{
        position: 'absolute', left: d.x, top: d.y, width: d.w, height: d.h, filter,
        transform: `translate(${tx}px, ${ty}px) rotate(${rot}deg) scale(${sc})`,
      }}
    />
  );
};

/**
 * Remplit tout l'espace laissé libre par le texte avec les dessins de la bibliothèque Figma.
 * Les zones à éviter sont mesurées dans la page : tout élément marqué data-keepout.
 */
export const DoodleField: React.FC<DoodleFieldProps> = props => {
  const p: Required<DoodleFieldProps> = {
    seed: 7, themes: [], big: [150, 260], small: [44, 90], gap: 16, themeShare: 0.5, opacity: 1, ...props,
  };
  const { width: W, height: H } = useVideoConfig();
  const ref = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Placed[] | null>(null);
  const [handle] = useState(() => delayRender('Placement des dessins'));

  useLayoutEffect(() => {
    let cancelled = false;
    fontsReady.then(() => {
      if (cancelled || !ref.current) return;
      const root = ref.current.parentElement!.getBoundingClientRect();
      const scale = root.width / W;
      const keep = [...document.querySelectorAll('[data-keepout]')].map(el => {
        const b = el.getBoundingClientRect();
        return { x: (b.left - root.left) / scale, y: (b.top - root.top) / scale, w: b.width / scale, h: b.height / scale };
      });
      setItems(pack(W, H, keep, p));
      continueRender(handle);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H, JSON.stringify(props)]);

  return (
    <AbsoluteFill ref={ref} style={{ opacity: p.opacity, pointerEvents: 'none' }}>
      {items?.map((d, i) => <Item key={i} d={d} />)}
    </AbsoluteFill>
  );
};
