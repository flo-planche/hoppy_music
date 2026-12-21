import React from 'react';
import { AbsoluteFill } from 'remotion';
import { colors, fonts } from '../brand/tokens';

export interface AgendaItem {
  /** « 20 MARS » */
  date: string;
  kind: 'session' | 'festival';
  /** Thème de Session (« Roller ») ou titre du festival (« Festival »). */
  name: string;
  place: string;
  day?: number;
  month?: string;
  /** « 20.03 » */
  dm?: string;
  theme?: string;
  /** Numéro de la Session tiré du titre du site (« #5 »). */
  num?: string;
  /** Numéro d'édition du festival, compté dans data/events.json. */
  edition?: number;
}

/**
 * Agenda fixe, dans la mise en page des stories Figma (« LA PROG’ ») : titre centré souligné,
 * lignes date + nom, mot « Session » au marqueur. Rien ne bouge : le texte est posé en dur.
 */
export const AgendaText: React.FC<{ title: string; subtitle: string; items: AgendaItem[]; footer: string; top: number; left: number; right: number }> = ({
  title, subtitle, items, footer, top, left, right,
}) => (
  <AbsoluteFill style={{ color: colors.text, paddingTop: top, paddingLeft: left, paddingRight: right }}>
    <div style={{ textAlign: 'center', marginTop: 70 }}>
      <div data-keepout style={{ display: 'inline-block', fontFamily: fonts.heading, fontWeight: 700, fontSize: 124, lineHeight: 1, letterSpacing: '0.01em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{title}</div>
      <div data-keepout style={{ display: 'flex', alignItems: 'center', gap: 18, margin: '14px auto 0', width: 620, fontFamily: fonts.body, fontWeight: 700, fontSize: 28, letterSpacing: '0.04em' }}>
        <div style={{ flex: 1, height: 3, background: colors.text }} />
        <span>{subtitle}</span>
        <div style={{ flex: 1, height: 3, background: colors.text }} />
      </div>
    </div>
    <div style={{ marginTop: 96, display: 'flex', flexDirection: 'column', gap: 54 }}>
      {items.map(it => (
        <div key={it.date + it.name} data-keepout style={{ display: 'flex', alignItems: 'baseline', gap: 34, paddingBottom: 6 }}>
          <div style={{ width: 250, flexShrink: 0 }}><span style={{ display: 'inline-block', fontFamily: fonts.heading, fontWeight: 700, fontSize: 54, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{it.date}</span></div>
          <div>
            <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 58, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
              {it.kind === 'session' ? (
                <>
                  <span style={{ fontFamily: fonts.session, fontWeight: 400, textTransform: 'none', fontSize: 50, marginRight: 14 }}>Session</span>
                  {it.name}
                </>
              ) : it.name}
            </div>
            <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 28, marginTop: 10, letterSpacing: '0.03em' }}>{it.place}</div>
          </div>
        </div>
      ))}
    </div>
    <div style={{ marginTop: 92, textAlign: 'center' }}><span data-keepout style={{ display: 'inline-block', fontFamily: fonts.body, fontSize: 32, lineHeight: 1.35 }}>{footer}</span></div>
  </AbsoluteFill>
);
