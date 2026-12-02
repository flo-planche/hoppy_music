// Dimensions intrinsèques des images de public/ (JPEG/PNG), pour width/height (CLS).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const cache = new Map();

/** @returns {{ width: number, height: number } | null} */
export function imageSize(src) {
  if (!src) return null;
  if (cache.has(src)) return cache.get(src);
  let size = null;
  try {
    const buf = readFileSync(join(process.cwd(), 'public', decodeURIComponent(src.replace(/^\//, ''))));
    if (buf[0] === 0x89 && buf[1] === 0x50) {
      size = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    } else if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
          size = { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
          break;
        }
        i += 2 + len;
      }
    }
  } catch { size = null; }
  cache.set(src, size);
  return size;
}

/** srcset 800/pleine taille à partir d'une photo normalisée (src800 facultatif). */
export function srcset(p) {
  if (!p?.src800 || !p.width) return undefined;
  return `${p.src800} 800w, ${p.src} ${p.width}w`;
}

/** Vignette 400 px d'une affiche (fichier « -400.jpg » à côté de l'original), sinon l'original. */
export function posterThumb(src) {
  const thumb = src.replace(/\.(jpe?g|png)$/i, '-400.jpg');
  return thumb !== src && imageSize(thumb) ? thumb : src;
}
