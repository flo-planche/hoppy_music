import React from 'react';
import { Composition, type CalculateMetadataFunction } from 'remotion';
import { FPS, formats, type FormatId } from './brand/tokens';
import { Boucle, boucleSchema, type BoucleProps } from './compositions/Boucle';
import { agendaFromEvents } from './data/agenda';

const metadata: CalculateMetadataFunction<BoucleProps> = ({ props }) => {
  const f = formats[props.format as FormatId];
  return { width: f.width, height: f.height, durationInFrames: Math.round(props.durationSeconds * FPS), fps: FPS };
};

const festivalVideo: BoucleProps['background'] = {
  type: 'video',
  src: 'videos/festival-2026-slow.mp4',
  rate: 0.33,
  startAt: 0.4,
  crossfade: 30,
};

const base: Omit<BoucleProps, 'format'> = {
  durationSeconds: 20,
  background: festivalVideo,
  overlay: 0.35,
  filtre: true,
  doodles: [],
  grain: 0.05,
  showSafeZones: true,
};

/** Agenda 2027 : dessins répartis dans les marges, chacun sur son rythme (cycles entiers sur 20 s). */
const agenda2027: Omit<BoucleProps, 'format'> = {
  ...base,
  overlay: 0.55,
  agenda: agendaFromEvents(2027),
  doodles: [],
  field: { seed: 11, themes: ['roller', 'festival', 'musique', 'biere'], big: [140, 230], small: [40, 80], gap: 18, themeShare: 0.6 },
};

export const Root: React.FC = () => (
  <>
    <Composition
      id="Agenda2027-story"
      component={Boucle}
      schema={boucleSchema}
      defaultProps={{ ...agenda2027, format: 'story' }}
      calculateMetadata={metadata}
      fps={FPS}
      width={formats.story.width}
      height={formats.story.height}
      durationInFrames={agenda2027.durationSeconds * FPS}
    />
    {(Object.keys(formats) as FormatId[]).map(format => (
      <Composition
        key={format}
        id={`Boucle-${format}`}
        component={Boucle}
        schema={boucleSchema}
        defaultProps={{ ...base, format }}
        calculateMetadata={metadata}
        fps={FPS}
        width={formats[format].width}
        height={formats[format].height}
        durationInFrames={base.durationSeconds * FPS}
      />
    ))}
  </>
);
