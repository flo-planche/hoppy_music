import React from 'react';
import { Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { useBoilFilter } from './Boil';
import { wave } from './loop';

export type Motion = 'float' | 'sway' | 'pulse' | 'spin' | 'bounce' | 'none';

export interface DoodleProps {
  /** Fichier dans public/doodles/ (SVG blanc exporté de Figma). */
  src: string;
  /** Position du centre et largeur, en % du cadre. */
  x: number;
  y: number;
  w: number;
  rotate?: number;
  motion?: Motion;
  /** Intensité du mouvement (1 = normal). */
  amp?: number;
  /** Nombre de cycles sur la durée de la boucle (entier pour boucler sans saut). */
  cycles?: number;
  /** Décalage de phase 0..1, pour que les dessins ne bougent pas tous ensemble. */
  offset?: number;
  boil?: boolean;
  opacity?: number;
}

export const Doodle: React.FC<DoodleProps> = ({
  src, x, y, w, rotate = 0, motion = 'float', amp = 1, cycles = 1, offset = 0, boil = true, opacity = 1,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames: d, width } = useVideoConfig();
  const filter = useBoilFilter();
  const px = (width * w) / 100;

  let tx = 0, ty = 0, r = rotate, s = 1;
  const k = amp;
  switch (motion) {
    case 'float':
      ty = wave(frame, d, cycles, px * 0.04 * k, offset);
      tx = wave(frame, d, cycles, px * 0.02 * k, offset + 0.25);
      r += wave(frame, d, cycles, 3 * k, offset + 0.5);
      break;
    case 'sway':
      r += wave(frame, d, cycles, 8 * k, offset);
      break;
    case 'pulse':
      s = 1 + Math.max(0, wave(frame, d, cycles, 0.08 * k, offset));
      break;
    case 'spin':
      r += ((frame / d) * 360 * cycles + offset * 360) % 360;
      break;
    case 'bounce':
      ty = -Math.abs(wave(frame, d, cycles, px * 0.08 * k, offset));
      break;
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: px,
        transform: `translate(-50%, -50%) translate(${tx}px, ${ty}px) rotate(${r}deg) scale(${s})`,
        opacity,
      }}
    >
      <Img src={staticFile('doodles/' + src)} style={{ width: '100%', display: 'block', filter: boil ? filter : undefined }} />
    </div>
  );
};
