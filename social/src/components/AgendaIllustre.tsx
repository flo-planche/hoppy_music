import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { colors, fonts } from '../brand/tokens';
import type { AgendaItem } from './AgendaText';
import { HoublonTrace, type TraceStyle } from './HoublonTrace';

type Props = { title: string; subtitle: string; items: AgendaItem[]; footer: string };

const label = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: fonts.body, fontWeight: 700, fontSize: size, letterSpacing: '0.12em', lineHeight: 1, textTransform: 'uppercase', ...extra,
});
const Name: React.FC<{ it: AgendaItem; size: number }> = ({ it, size }) => (
  <span style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: size, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
    {it.kind === 'session' && <span style={{ fontFamily: fonts.session, fontWeight: 400, textTransform: 'none', fontSize: size * 0.82, marginRight: size * 0.22 }}>Session</span>}
    {it.num && <span style={{ marginRight: size * 0.3 }}>{it.num}</span>}
    {it.name}
    {it.edition && <span style={{ fontFamily: fonts.body, fontWeight: 400, textTransform: 'none', fontSize: size * 0.7, marginLeft: size * 0.3, letterSpacing: '0.02em' }}>{it.edition}e édition</span>}
  </span>
);

/** Les quatre pistes : la soirée, la date en grand à droite (pas d'adresse). */
const Pistes: React.FC<Props & { top: number; L?: number; R?: number; pad?: number; nameSize?: number; dateSize?: number; rule?: number; noFooter?: boolean }> = ({ items, footer, top, L = 90, R = 990, pad = 28, nameSize = 50, dateSize = 70, rule = 4, noFooter }) => (
  <div style={{ position: 'absolute', top, left: L, width: R - L }}>
    <div style={{ height: rule, background: colors.text }} />
    {items.map(it => (
      <div key={it.dm} style={{ display: 'flex', alignItems: 'center', gap: 26, padding: `${pad}px 0`, borderBottom: '2px solid rgba(251,252,251,0.5)' }}>
        <div style={{ flex: 1 }}>
          <Name it={it} size={nameSize} />
        </div>
        <span style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: dateSize, lineHeight: 1 }}>{it.dm}</span>
      </div>
    ))}
    {!noFooter && <div style={{ marginTop: 26, textAlign: 'center', ...label(24, { letterSpacing: '0.04em', textTransform: 'none', fontWeight: 400 }) }}>{footer}</div>}
  </div>
);

/** A. LE DISQUE — les dessins forment un vinyle, l'étiquette centrale porte l'année. */
export const DISQUE = { cx: 540, cy: 590, r: 365, inner: 185 };
export const AgendaDisque: React.FC<Props> = p => (
  <AbsoluteFill style={{ color: colors.text }}>
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <circle cx={DISQUE.cx} cy={DISQUE.cy} r={160} fill="none" stroke={colors.text} strokeWidth={5} />
    </svg>
    <div style={{ position: 'absolute', top: DISQUE.cy - 84, left: DISQUE.cx - 150, width: 300, textAlign: 'center' }}>
      <div style={label(22, { letterSpacing: '0.3em' })}>Agenda</div>
      <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 124, lineHeight: 1, marginTop: 6 }}>2027</div>
    </div>
    <Pistes {...p} top={1070} />
  </AbsoluteFill>
);

/** B. LA POCHETTE — un carré plein de dessins, comme une pochette d'album, le titre posé au centre. */
export const POCHETTE = { x: 64, y: 190, w: 952, h: 760, title: { x: 160, y: 455, w: 760, h: 260 } };
export const AgendaPochette: React.FC<Props> = p => (
  <AbsoluteFill style={{ color: colors.text }}>
    <div style={{ position: 'absolute', left: POCHETTE.title.x, top: POCHETTE.title.y, width: POCHETTE.title.w, height: POCHETTE.title.h, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <div style={label(24, { letterSpacing: '0.3em' })}>Hoppy Music · Louvres (95)</div>
      <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 120, lineHeight: 1, marginTop: 16, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Agenda 2027</div>
    </div>
    <Pistes {...p} top={1070} />
  </AbsoluteFill>
);

/** C. LE FIL ILLUSTRÉ — le trait relie les dates, chaque date a sa petite scène dessinée. */
export const FIL2_STOPS = [620, 880, 1140, 1400].map(y => ({ x: 110, y }));
export const FIL2_PATH =
  'M 110 480 C 80 530, 140 580, 110 620 C 76 690, 150 720, 130 770 C 112 816, 72 796, 84 770 C 98 744, 140 810, 110 880 C 78 950, 148 980, 118 1030 C 96 1070, 76 1100, 110 1140 C 146 1195, 76 1235, 98 1285 C 112 1317, 148 1309, 136 1283 C 122 1255, 84 1330, 110 1400 C 130 1450, 98 1490, 114 1530';
export const AgendaFilIllustre: React.FC<Props> = ({ items, footer }) => (
  <AbsoluteFill style={{ color: colors.text }}>
    <div style={{ position: 'absolute', top: 262, left: 80 }}>
      <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 104, lineHeight: 1, textTransform: 'uppercase' }}>Agenda 2027</div>
      <div style={label(24, { marginTop: 16, letterSpacing: '0.3em' })}>Hoppy Music · Louvres (95)</div>
    </div>
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <path d={FIL2_PATH} fill="none" stroke={colors.text} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      {FIL2_STOPS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={18} fill={colors.text} />)}
    </svg>
    {items.slice(0, 4).map((it, i) => (
      <div key={it.dm} style={{ position: 'absolute', top: FIL2_STOPS[i].y - 36, left: 168 }}>
        <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 76, lineHeight: 0.9, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{it.day} {it.month}</div>
        <div style={{ marginTop: 12 }}><Name it={it} size={40} /></div>
      </div>
    ))}
    <div style={{ position: 'absolute', top: 1600, left: 168, ...label(26, { letterSpacing: '0.04em', textTransform: 'none', fontWeight: 400 }) }}>{footer}</div>
  </AbsoluteFill>
);

/** D. LE HOUBLON DU T-SHIRT : le dessin du t-shirt en tête, le titre, les quatre soirées. Aéré, sans sous-titre ni pied. */
export const TSHIRT = { w: 952, h: 1133, height: 620, top: 330 };
export const AgendaTshirt: React.FC<Props & { trace?: TraceStyle }> = ({ trace, ...p }) => {
  const w = TSHIRT.height * TSHIRT.w / TSHIRT.h;
  const titleTop = TSHIRT.top + TSHIRT.height + 64;
  return (
    <AbsoluteFill style={{ color: colors.text }}>
      {trace
        ? <HoublonTrace style={trace} left={540 - w / 2} top={TSHIRT.top} height={TSHIRT.height} />
        : <Img src={staticFile('doodles/houblon-tshirt.svg')} style={{ position: 'absolute', top: TSHIRT.top, left: 540 - w / 2, width: w, height: TSHIRT.height }} />}
      <div style={{ position: 'absolute', top: titleTop, left: 0, width: 1080, textAlign: 'center', fontFamily: fonts.heading, fontWeight: 700, fontSize: 84, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Agenda 2027</div>
      <Pistes {...p} top={titleTop + 84 + 56} L={150} R={930} pad={26} nameSize={38} dateSize={52} rule={3} noFooter />
    </AbsoluteFill>
  );
};
