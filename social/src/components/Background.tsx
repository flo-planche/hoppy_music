import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { wave } from './loop';

export interface BackgroundProps {
  type: 'video' | 'photo';
  /** Fichier dans public/ (videos/… ou site/…). */
  src: string;
  /** Vitesse de lecture : 0.5 = ralenti x2. */
  rate?: number;
  /** Début de l'extrait dans la vidéo source, en secondes. */
  startAt?: number;
  /** Fondu de bouclage, en images. */
  crossfade?: number;
}

const cover: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'var(--focus-x, 50%) 50%' };

/**
 * Vidéo au ralenti qui boucle sans saut : sur les dernières images, le début de l'extrait
 * revient en fondu, si bien que la dernière image rejoint la première.
 */
const LoopVideo: React.FC<Required<Omit<BackgroundProps, 'type'>>> = ({ src, rate, startAt, crossfade }) => {
  const frame = useCurrentFrame();
  const { durationInFrames: d, fps } = useVideoConfig();
  const start = Math.round(startAt * fps);
  const back = Math.round(crossfade * rate);
  if (start < back) throw new Error(`startAt trop petit : au moins ${(back / fps).toFixed(2)} s pour le fondu de bouclage.`);
  const fade = interpolate(frame, [d - crossfade, d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill>
      <OffthreadVideo src={staticFile(src)} trimBefore={start} playbackRate={rate} muted style={cover} />
      <Sequence from={d - crossfade} durationInFrames={crossfade} layout="none">
        <AbsoluteFill style={{ opacity: fade }}>
          <OffthreadVideo src={staticFile(src)} trimBefore={start - back} playbackRate={rate} muted style={cover} />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};

/** Photo avec un très léger mouvement de caméra bouclé (en attendant une vidéo). */
const LoopPhoto: React.FC<{ src: string }> = ({ src }) => {
  const frame = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const s = 1.08 + wave(frame, d, 1, 0.025);
  const x = wave(frame, d, 1, 1.2, 0.25);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img src={staticFile(src)} style={{ ...cover, transform: `scale(${s}) translateX(${x}%)` }} />
    </AbsoluteFill>
  );
};

export const Background: React.FC<BackgroundProps> = ({ type, src, rate = 0.5, startAt = 1, crossfade = 20 }) =>
  type === 'video' ? <LoopVideo src={src} rate={rate} startAt={startAt} crossfade={crossfade} /> : <LoopPhoto src={src} />;
