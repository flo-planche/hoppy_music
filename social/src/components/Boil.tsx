import React from 'react';
import { useCurrentFrame } from 'remotion';
import { boilStep } from './loop';

export const BOIL_VARIANTS = 4;

/**
 * Filtres SVG du « tremblement » de trait (line boil des dessins animés faits main) :
 * une version déformée différente toutes les 3 images. À placer une fois par composition.
 */
export const BoilDefs: React.FC<{ scale?: number }> = ({ scale = 2.2 }) => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
    <defs>
      {Array.from({ length: BOIL_VARIANTS }, (_, i) => (
        <filter key={i} id={`hm-boil-${i}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={i * 7 + 3} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={scale} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      ))}
    </defs>
  </svg>
);

/** Filtre CSS à appliquer à un dessin pour l'image courante. */
export const useBoilFilter = (every = 3) => {
  const frame = useCurrentFrame();
  return `url(#hm-boil-${boilStep(frame, every, BOIL_VARIANTS)})`;
};
