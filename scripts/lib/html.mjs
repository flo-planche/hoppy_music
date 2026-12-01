// Utilitaires HTML : échappement, JSON-LD, indentation, images.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.mjs';

export function esc(value) {
  return String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** Sérialise du JSON-LD sans possibilité de fermer la balise <script>. */
export function jsonLd(data) {
  const json = JSON.stringify(data, null, 2)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `<script type="application/ld+json">\n${json}\n</script>`;
}

export function indent(html, spaces) {
  const pad = ' '.repeat(spaces);
  return html.split('\n').map(l => (l.trim() ? pad + l : l)).join('\n');
}

export const sizeCache = new Map();
/** Dimensions intrinsèques d'une image JPEG/PNG du dépôt (null si inconnues). */
export function imageSize(src) {
  if (sizeCache.has(src)) return sizeCache.get(src);
  let size = null;
  try {
    const buf = readFileSync(join(ROOT, src.replace(/^\//, '')));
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
  sizeCache.set(src, size);
  return size;
}

export function imgTag({ src, alt }, attrs = '') {
  const size = imageSize(src);
  const dims = size ? ` width="${size.width}" height="${size.height}"` : '';
  return `<img src="${esc(src)}" alt="${esc(alt)}"${dims}${attrs ? ' ' + attrs : ''}>`;
}
