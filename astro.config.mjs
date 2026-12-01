// @ts-check
import { defineConfig } from 'astro/config';

// Recharge complète du serveur de dev quand data/*.json change (lu via fs, hors graphe Vite).
const watchData = {
  name: 'hoppy-watch-data',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    server.watcher.add('data');
    server.watcher.on('change', file => {
      if (/[\/]data[\/][^\/]+\.json$/.test(file)) server.ws.send({ type: 'full-reload' });
    });
  },
};

export default defineConfig({
  site: 'https://www.hoppymusic.fr',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Ancien comportement (true) : espaces conservés entre éléments en ligne (textes éditoriaux).
  compressHTML: true,
  // Avec <ClientRouter />, prefetchAll vaut true : chaque lien interne est préchargé au survol.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // HOPPY_OUT_DIR : utilisé par les tests pour construire dans un dossier temporaire.
  outDir: process.env.HOPPY_OUT_DIR || './dist',
  vite: { plugins: [watchData] },
});
