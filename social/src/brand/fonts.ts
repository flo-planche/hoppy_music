import { continueRender, delayRender, staticFile } from 'remotion';

const faces: Array<[string, string, string]> = [
  ['Reem Kufi', 'reem-kufi-latin-700-normal.woff2', '700'],
  ['Quattrocento Sans', 'quattrocento-sans-latin-400-normal.woff2', '400'],
  ['Quattrocento Sans', 'quattrocento-sans-latin-700-normal.woff2', '700'],
  ['Permanent Marker', 'permanent-marker-latin-400-normal.woff2', '400'],
];

let loaded = false;
let resolveReady: () => void;
/** Résolue quand les polices de la charte sont chargées. */
export const fontsReady = new Promise<void>(r => (resolveReady = r));

/** Charge les polices de la charte avant la première image rendue. */
export function loadBrandFonts() {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  const handle = delayRender('Polices Hoppy Music');
  Promise.all(
    faces.map(async ([family, file, weight]) => {
      const face = new FontFace(family, `url(${staticFile('fonts/' + file)}) format('woff2')`, { weight });
      await face.load();
      document.fonts.add(face);
    }),
  ).then(() => { resolveReady(); continueRender(handle); });
}
