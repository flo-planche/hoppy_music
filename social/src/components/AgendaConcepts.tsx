import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { colors, fonts } from '../brand/tokens';
import type { AgendaItem } from './AgendaText';

type Props = { title: string; subtitle: string; items: AgendaItem[]; footer: string };

/** Un dessin du Figma par date, choisi pour le thème de la soirée. */
const PICTO: Record<string, string> = { roller: 'm587', guinguette: 'm000', afro: 'm183', festival: 'm665' };
const Picto: React.FC<{ theme?: string; size: number; style?: React.CSSProperties }> = ({ theme, size, style }) => (
  <Img src={staticFile(`doodles/lib/${PICTO[theme || 'festival'] || 'm184'}.svg`)} style={{ width: size, height: size, objectFit: 'contain', ...style }} />
);

const Name: React.FC<{ it: AgendaItem; size: number }> = ({ it, size }) => (
  <span style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: size, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
    {it.kind === 'session' && <span style={{ fontFamily: fonts.session, fontWeight: 400, textTransform: 'none', fontSize: size * 0.82, marginRight: size * 0.22 }}>Session</span>}
    {it.name}
  </span>
);

const label = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: fonts.body, fontWeight: 700, fontSize: size, letterSpacing: '0.12em', lineHeight: 1, textTransform: 'uppercase', ...extra,
});

/**
 * 1. LE CALENDRIER — les dates sont l'image. Quatre cases, quatre chiffres géants,
 * un dessin par soirée. Se lit en une seconde : quel jour, quoi, où.
 */
export const AgendaCalendrier: React.FC<Props> = ({ items, footer }) => {
  const X0 = 80, X1 = 920, Y0 = 430, CW = (X1 - X0) / 2, CH = 510;
  return (
    <AbsoluteFill style={{ color: colors.text }}>
      <div style={{ position: 'absolute', top: 236, left: X0, width: X1 - X0, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <span style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 120, lineHeight: 1 }}>2027</span>
        <span style={label(26, { textAlign: 'right', lineHeight: 1.4, paddingBottom: 6 })}>Hoppy Music<br />Louvres (95)</span>
      </div>
      {/* filets de la grille, au trait plein comme les filets des posts */}
      <div style={{ position: 'absolute', left: X0, top: Y0 - 30, width: X1 - X0, height: 4, background: colors.text }} />
      <div style={{ position: 'absolute', left: X0, top: Y0 + CH, width: X1 - X0, height: 2, background: colors.text, opacity: 0.6 }} />
      <div style={{ position: 'absolute', left: X0 + CW, top: Y0, width: 2, height: CH * 2 - 70, background: colors.text, opacity: 0.6 }} />
      {items.slice(0, 4).map((it, i) => {
        const cx = X0 + (i % 2) * CW, cy = Y0 + Math.floor(i / 2) * CH;
        return (
          <div key={it.dm} style={{ position: 'absolute', left: cx + (i % 2 ? 34 : 0), top: cy + 30, width: CW - 34, height: CH - 40 }}>
            <Picto theme={it.theme} size={112} style={{ position: 'absolute', right: -8, top: 10 }} />
            <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 230, lineHeight: 0.8, marginTop: 24, letterSpacing: '-0.02em' }}>{String(it.day).padStart(2, '0')}</div>
            <div style={label(30, { marginTop: 22 })}>{it.month}</div>
            <div style={{ marginTop: 34 }}><Name it={it} size={37} /></div>
            <div style={label(24, { marginTop: 12, letterSpacing: '0.04em' })}>{it.place}</div>
          </div>
        );
      })}
      <div style={{ position: 'absolute', top: Y0 + CH * 2 + 20, left: X0, width: X1 - X0, ...label(26, { letterSpacing: '0.04em', textTransform: 'none', fontWeight: 400 }) }}>{footer}</div>
    </AbsoluteFill>
  );
};

/**
 * 2. LA TRACKLIST — la saison comme le dos d'un vinyle : un disque, un titre, quatre pistes.
 * Le langage de la musique pour annoncer de la musique.
 */
export const AgendaTracklist: React.FC<Props> = ({ items, footer }) => {
  const L = 84, R = 916;
  return (
    <AbsoluteFill style={{ color: colors.text }}>
      <Img src={staticFile('doodles/lib/m012.svg')} style={{ position: 'absolute', left: 540 - 110, top: 240, width: 220, height: 140, objectFit: 'contain' }} />
      <div style={{ position: 'absolute', top: 420, left: L, width: R - L, textAlign: 'center' }}>
        <div style={label(28, { letterSpacing: '0.3em' })}>Hoppy Music · Louvres (95)</div>
        <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 112, lineHeight: 1, marginTop: 18, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Saison 2027</div>
      </div>
      <div style={{ position: 'absolute', top: 640, left: L, width: R - L }}>
        <div style={{ height: 4, background: colors.text }} />
        {items.map((it, i) => (
          <div key={it.dm} style={{ display: 'flex', alignItems: 'center', gap: 26, padding: '34px 0', borderBottom: `2px solid rgba(251,252,251,0.55)` }}>
            <span style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 40, width: 60, opacity: 0.8 }}>{String(i + 1).padStart(2, '0')}</span>
            <div style={{ flex: 1 }}>
              <Name it={it} size={44} />
              <div style={label(24, { marginTop: 10, letterSpacing: '0.04em' })}>{it.place}</div>
            </div>
            <span style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 72, lineHeight: 1 }}>{it.dm}</span>
          </div>
        ))}
        <div style={{ marginTop: 36, textAlign: 'center', ...label(26, { letterSpacing: '0.04em', textTransform: 'none', fontWeight: 400 }) }}>{footer}</div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * 3. LE FIL — un seul trait de marqueur traverse l'année et relie les quatre soirées.
 * En vidéo, c'est ce trait qui se dessine et vient « allumer » chaque date.
 */
export const FIL_STOPS = [
  { x: 130, y: 545 }, { x: 130, y: 775 }, { x: 130, y: 1005 }, { x: 130, y: 1235 },
];
/** Le tracé est dessiné pour des arrêts à 560/805/1050/1295 : on le recale sur FIL_STOPS. */
export const FIL_FIT = 'translate(0 19.3) scale(1 0.9388)';
export const FIL_PATH =
  'M 130 440 C 100 480, 160 520, 130 560 C 96 620, 170 650, 150 700 C 132 744, 92 724, 104 700 C 118 676, 160 740, 130 805 C 98 870, 168 900, 138 950 C 116 990, 96 1010, 130 1050 C 166 1100, 96 1140, 118 1190 C 132 1222, 168 1214, 156 1188 C 142 1160, 104 1240, 130 1295 C 150 1340, 118 1380, 134 1420';

export const AgendaFil: React.FC<Props & { progress?: number }> = ({ items, footer }) => (
  <AbsoluteFill style={{ color: colors.text }}>
    <div style={{ position: 'absolute', top: 236, left: 80, width: 860 }}>
      <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 112, lineHeight: 1, textTransform: 'uppercase' }}>Agenda 2027</div>
      <div style={label(26, { marginTop: 18, letterSpacing: '0.3em' })}>Hoppy Music · Louvres (95)</div>
    </div>
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <path d={FIL_PATH} transform={FIL_FIT} vectorEffect="non-scaling-stroke" fill="none" stroke={colors.text} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      {FIL_STOPS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={20} fill={colors.text} />)}
    </svg>
    {items.slice(0, 4).map((it, i) => {
      const s = FIL_STOPS[i];
      return (
        <div key={it.dm} style={{ position: 'absolute', top: s.y - 40, left: s.x + 66 }}>
          <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 80, lineHeight: 0.9, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{it.day} {it.month}</div>
          <div style={{ marginTop: 14 }}><Name it={it} size={44} /></div>
          <div style={label(24, { marginTop: 10, letterSpacing: '0.04em' })}>{it.place}</div>
        </div>
      );
    })}
    {items.slice(0, 4).map((it, i) => {
      const s = FIL_STOPS[i];
      return <Picto key={'p' + it.dm} theme={it.theme} size={120} style={{ position: 'absolute', top: s.y - 20, left: 820 }} />;
    })}
    <div style={{ position: 'absolute', top: 1450, left: 196, width: 700, ...label(26, { letterSpacing: '0.04em', textTransform: 'none', fontWeight: 400 }) }}>{footer}</div>
  </AbsoluteFill>
);
