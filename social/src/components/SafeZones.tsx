import React from 'react';
import { AbsoluteFill, getRemotionEnvironment } from 'remotion';

/** Repères des zones masquées par l'interface de l'appli. Visibles dans le Studio seulement. */
export const SafeZones: React.FC<{ safe: { top: number; bottom: number; left: number; right: number }; show: boolean }> = ({ safe, show }) => {
  if (!show || getRemotionEnvironment().isRendering) return null;
  const band = 'rgba(255, 60, 60, 0.18)';
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: safe.top, background: band }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: safe.bottom, background: band }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: safe.left, background: band }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: safe.right, background: band }} />
    </AbsoluteFill>
  );
};
