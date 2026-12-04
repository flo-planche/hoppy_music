// @ts-check
import { defineConfig } from 'astro/config';
import faqLd from './src/lib/faq-ld.mjs';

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
  // FAQPage ajouté au JSON-LD des pages qui ont une FAQ (lue dans le HTML rendu).
  integrations: [faqLd()],
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Ancien comportement (true) : espaces conservés entre éléments en ligne (textes éditoriaux).
  compressHTML: true,
  // Avec <ClientRouter />, prefetchAll vaut true : chaque lien interne est préchargé au survol.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // HOPPY_OUT_DIR : utilisé par les tests pour construire dans un dossier temporaire.
  outDir: process.env.HOPPY_OUT_DIR || './dist',
  // HOPPY_CACHE_DIR : caches Astro et Vite propres à un build (tests), pour qu'un build ne
  // relise pas ceux d'un autre build ou du serveur de dev lancé en même temps.
  ...(process.env.HOPPY_CACHE_DIR ? { cacheDir: process.env.HOPPY_CACHE_DIR } : {}),
  vite: {
    plugins: [watchData],
    ...(process.env.HOPPY_CACHE_DIR ? { cacheDir: process.env.HOPPY_CACHE_DIR + '/vite' } : {}),
  },
});
