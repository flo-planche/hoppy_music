import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { z } from 'zod';
import { loadBrandFonts } from '../brand/fonts';
import { colors, formats, type FormatId } from '../brand/tokens';
import { Background } from '../components/Background';
import { BoilDefs } from '../components/Boil';
import { Doodle } from '../components/Doodle';
import { DoodleField } from '../components/DoodleField';
import { AgendaCentre } from '../components/AgendaCentre';
import { AgendaCalendrier, AgendaFil, AgendaTracklist } from '../components/AgendaConcepts';
import { AgendaDisque, AgendaFilIllustre, AgendaPochette, AgendaTshirt } from '../components/AgendaIllustre';
import { DoodleLayout } from '../components/DoodleLayout';
import { Filtre } from '../components/Filtre';
import { Grain } from '../components/Grain';
import { SafeZones } from '../components/SafeZones';

loadBrandFonts();

const doodle = z.object({
  src: z.string(),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  rotate: z.number().optional(),
  motion: z.enum(['float', 'sway', 'pulse', 'spin', 'bounce', 'none']).optional(),
  amp: z.number().optional(),
  cycles: z.number().int().optional(),
  offset: z.number().optional(),
  opacity: z.number().optional(),
});

export const boucleSchema = z.object({
  format: z.enum(['story', 'reel', 'post', 'google', 'facebook']),
  durationSeconds: z.number().min(2).max(30),
  background: z.object({
    type: z.enum(['video', 'photo']),
    src: z.string(),
    rate: z.number().optional(),
    startAt: z.number().optional(),
    crossfade: z.number().optional(),
    /** Cadrage horizontal de la vidéo/photo dans le cadre, en % (50 = centré). */
    focusX: z.number().optional(),
  }),
  /** Voile sombre sur le fond, 0..1. */
  overlay: z.number().min(0).max(1),
  /** Calque fixe par-dessus (PNG transparent exporté de Figma : textes, logo). */
  layer: z.string().optional(),
  doodles: z.array(doodle),
  /** Remplissage automatique de l'espace libre par les dessins (facultatif). */
  field: z.object({ seed: z.number().optional(), themes: z.array(z.string()).optional(), big: z.tuple([z.number(), z.number()]).optional(), small: z.tuple([z.number(), z.number()]).optional(), gap: z.number().optional(), themeShare: z.number().optional(), opacity: z.number().optional() }).optional(),
  /** Textures « filtre » des posts Figma. */
  filtre: z.boolean(),
  /** Agenda posé en dur par-dessus (facultatif). */
  agenda: z.object({
    title: z.string(),
    subtitle: z.string(),
    footer: z.string(),
    items: z.array(z.object({ date: z.string(), kind: z.enum(['session', 'festival']), name: z.string(), place: z.string(), day: z.number().optional(), month: z.string().optional(), dm: z.string().optional(), theme: z.string().optional() })),
  }).optional(),
  /** Composition de dessins calculée par scripts/pack.mjs. */
  layout: z.string().optional(),
  /** Concept de mise en page de l'agenda. */
  /** Tracé animé du houblon du t-shirt (concept tshirt). */
  trace: z.enum(['centre', 'main', 'silhouette']).optional(),
  concept: z.enum(['centre', 'calendrier', 'tracklist', 'fil', 'disque', 'pochette', 'filillustre', 'tshirt']).optional(),
  /** Haut du bloc agenda, en px. */
  agendaTop: z.number().optional(),
  /** Texte seul sur fond transparent (sert à mesurer les zones de texte). */
  textOnly: z.boolean().optional(),
  grain: z.number().min(0).max(0.3),
  showSafeZones: z.boolean(),
});

export type BoucleProps = z.infer<typeof boucleSchema>;

/**
 * Boucle infinie : fond vidéo au ralenti (ou photo), voile, calque fixe, dessins qui bougent.
 * Aucune apparition de texte : tout ce qui est écrit reste fixe du début à la fin.
 */
export const Boucle: React.FC<BoucleProps> = ({ format, background, overlay, filtre, agenda, field, layer, doodles, grain, showSafeZones, layout, agendaTop, textOnly, concept, trace }) => {
  const f = formats[format as FormatId];
  const C = { calendrier: AgendaCalendrier, tracklist: AgendaTracklist, fil: AgendaFil, disque: AgendaDisque, pochette: AgendaPochette, filillustre: AgendaFilIllustre, tshirt: AgendaTshirt }[concept as string];
  const text = agenda && (C ? <C {...agenda} trace={trace} /> : <AgendaCentre {...agenda} top={agendaTop ?? f.safe.top + 80} />);
  if (textOnly) return <AbsoluteFill>{text}</AbsoluteFill>;
  return (
    <AbsoluteFill style={{ backgroundColor: colors.bg }}>
      <BoilDefs />
      <AbsoluteFill style={{ ['--focus-x' as string]: `${background.focusX ?? 50}%` }}>
        <Background {...background} />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: `rgba(24,22,23,${overlay})` }} />
      {filtre && <Filtre />}
      <Grain opacity={grain} />
      {layer && <Img src={staticFile(layer)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
      {text}
      {layout && <DoodleLayout name={layout} />}
      {field && <DoodleField {...field} />}
      {doodles.map((d, i) => <Doodle key={i} {...d} />)}
      <SafeZones safe={f.safe} show={showSafeZones} />
    </AbsoluteFill>
  );
};
