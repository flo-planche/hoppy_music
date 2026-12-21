import React, { useEffect, useState } from 'react';
import { AbsoluteFill, cancelRender, continueRender, delayRender, Img, staticFile } from 'remotion';

export type LayoutItem = { id: string; kind: string; cx: number; cy: number; w: number; h: number; rot: number };

/** Dessins placés par scripts/pack.mjs (public/layouts/<nom>.json). Image fixe : aucune animation ici. */
export const DoodleLayout: React.FC<{ name: string }> = ({ name }) => {
  const [items, setItems] = useState<LayoutItem[]>([]);
  const [handle] = useState(() => delayRender(`Composition ${name}`));
  useEffect(() => {
    fetch(staticFile(`layouts/${name}.json`)).then(r => r.json()).then(j => { setItems(j.items); continueRender(handle); }).catch(cancelRender);
  }, [name, handle]);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {items.map((d, i) => (
        <Img key={i} src={staticFile(`doodles/lib/${d.id}.svg`)}
          style={{ position: 'absolute', left: d.cx - d.w / 2, top: d.cy - d.h / 2, width: d.w, height: d.h, transform: `rotate(${d.rot}deg)` }} />
      ))}
    </AbsoluteFill>
  );
};
