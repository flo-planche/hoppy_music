import React from 'react';
import { AbsoluteFill } from 'remotion';
import { colors, fonts } from '../brand/tokens';
import type { AgendaItem } from './AgendaText';

/**
 * Agenda centré, posé en dur : titre, ville entre deux filets, puis pour chaque date
 * la date en petites capitales, le nom (« Session » au marqueur) et le lieu.
 */
export const AgendaCentre: React.FC<{ title: string; subtitle: string; items: AgendaItem[]; footer: string; top: number }> = ({ title, subtitle, items, footer, top }) => (
  <AbsoluteFill style={{ color: colors.text, alignItems: 'center', paddingTop: top, textAlign: 'center' }}>
    <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 118, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{title}</div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 16, width: 560, fontFamily: fonts.body, fontWeight: 700, fontSize: 28, letterSpacing: '0.06em' }}>
      <div style={{ flex: 1, height: 3, background: colors.text }} />
      <span>{subtitle}</span>
      <div style={{ flex: 1, height: 3, background: colors.text }} />
    </div>
    <div style={{ marginTop: 74, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 46 }}>
      {items.map(it => (
        <div key={it.date + it.name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 30, letterSpacing: '0.12em', lineHeight: 1 }}>{it.date}</div>
          <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 66, lineHeight: 1, marginTop: 10, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
            {it.kind === 'session' ? (
              <>
                <span style={{ fontFamily: fonts.session, fontWeight: 400, textTransform: 'none', fontSize: 56, marginRight: 16 }}>Session</span>
                {it.name}
              </>
            ) : it.name}
          </div>
          <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 26, letterSpacing: '0.05em', marginTop: 10, lineHeight: 1 }}>{it.place}</div>
        </div>
      ))}
    </div>
    <div style={{ marginTop: 74, fontFamily: fonts.body, fontSize: 32, lineHeight: 1.3 }}>{footer}</div>
  </AbsoluteFill>
);
