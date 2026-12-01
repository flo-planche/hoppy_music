#!/usr/bin/env node
// Serveur statique sans dépendance qui sert dist/ comme Vercel (utilisé par les tests
// de build ; pour prévisualiser, `npm run preview` suffit) :
//   - /dossier/ sert /dossier/index.html
//   - /dossier (sans slash final) redirige en 308 vers /dossier/ (trailingSlash: true)
//   - une URL inconnue renvoie 404.html avec un vrai statut 404
// Usage : node scripts/serve.mjs [port] [dossier]   (dossier : dist par défaut)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../dist', import.meta.url)));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

async function isFile(p) {
  try { return (await stat(p)).isFile(); } catch { return false; }
}
async function isDir(p) {
  try { return (await stat(p)).isDirectory(); } catch { return false; }
}

export function createSiteServer(root = ROOT) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      const target = normalize(join(root, pathname));
      if (!target.startsWith(root + sep) && target !== root) {
        res.writeHead(400).end('Bad request');
        return;
      }
      let file = null;
      if (pathname.endsWith('/')) {
        if (await isFile(join(target, 'index.html'))) file = join(target, 'index.html');
      } else if (await isFile(target)) {
        file = target;
      } else if (await isDir(target) && await isFile(join(target, 'index.html'))) {
        res.writeHead(308, { Location: pathname + '/' + url.search }).end();
        return;
      }
      if (!file) {
        const body = await readFile(join(root, '404.html')).catch(() => 'Not found');
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(body);
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch (err) {
      res.writeHead(500).end(String(err));
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] || 4173);
  createSiteServer(process.argv[3] ? resolve(process.argv[3]) : ROOT).listen(port, () => console.log(`Hoppy Music → http://localhost:${port}/`));
}
