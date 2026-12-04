// Intégration Astro : après le build, chaque page qui contient des questions de FAQ
// (<details class="faq-item">, composant FaqItem) reçoit un nœud FAQPage dans son JSON-LD.
// Les questions et réponses sont lues dans le HTML rendu : une seule source, la page.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeLd } from './jsonld.mjs';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, k) => {
  if (k[0] === '#') return String.fromCodePoint(k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1)));
  return ENTITIES[k] ?? m;
});
// Texte brut d'un fragment : les éléments de liste deviennent « ; », la ponctuation française
// (espace avant « : ? ! ; ») est gardée, seules les espaces parasites autour des balises partent.
const text = html => decode(html.replace(/<\/li>\s*<li[^>]*>/g, ' ; ').replace(/<\/ul>/g, '. ').replace(/<[^>]+>/g, ' '))
  .replace(/\s+/g, ' ').replace(/\s+([.,)])/g, '$1').replace(/\(\s+/g, '(').replace(/(\w[’'])\s+/g, '$1').trim();

/** @param {string} html */
export function faqItems(html) {
  const items = [];
  for (const m of html.matchAll(/<details class="faq-item"[^>]*>([\s\S]*?)<\/details>/g)) {
    const q = /<span class="faq-q">([\s\S]*?)<\/span>/.exec(m[1]);
    const a = /<div class="faq-a">([\s\S]*)<\/div>\s*$/.exec(m[1]);
    if (q && a) items.push({ question: text(q[1]), answer: text(a[1]) });
  }
  return items;
}

/** @param {string} html */
export function withFaqLd(html) {
  const items = faqItems(html);
  if (!items.length) return html;
  const re = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;
  const m = re.exec(html);
  if (!m) return html;
  const graph = JSON.parse(m[2])['@graph'];
  graph.push({
    '@type': 'FAQPage',
    mainEntity: items.map(i => ({ '@type': 'Question', name: i.question, acceptedAnswer: { '@type': 'Answer', text: i.answer } })),
  });
  return html.replace(re, (_, open, __, close) => open + serializeLd(graph) + close);
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(join(dir, f.name)) : f.name.endsWith('.html') ? [join(dir, f.name)] : []));
}

export default function faqLd() {
  return {
    name: 'hoppy-faq-ld',
    hooks: {
      /** @param {{ dir: URL }} opts */
      'astro:build:done': ({ dir }) => {
        for (const file of walk(fileURLToPath(dir))) {
          const html = readFileSync(file, 'utf8');
          if (!html.includes('class="faq-item"')) continue;
          writeFileSync(file, withFaqLd(html));
        }
      },
    },
  };
}
