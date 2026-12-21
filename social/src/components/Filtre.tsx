import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

const full: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover' };

/**
 * Le « filtre » des posts Figma (groupe « filtre » des stories) : une texture colorée en
 * Éclaircir (≈10 %) et un grain en Incrustation (≈16 %). Opacités déjà intégrées aux PNG.
 */
export const Filtre: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <AbsoluteFill style={{ mixBlendMode: 'lighten' }}>
      <Img src={staticFile('textures/filtre-eclaircir.png')} style={full} />
    </AbsoluteFill>
    <AbsoluteFill style={{ mixBlendMode: 'overlay' }}>
      <Img src={staticFile('textures/filtre-incrustation.png')} style={full} />
    </AbsoluteFill>
  </AbsoluteFill>
);
