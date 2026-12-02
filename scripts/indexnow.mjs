// Prévient Bing (et les moteurs IndexNow : Yandex, Seznam, Naver…) des pages modifiées.
// Lancé par .github/workflows/indexnow.yml après chaque déploiement de production réussi.
//
// 1. Lit le sitemap en ligne et télécharge chaque page.
// 2. Calcule une empreinte du contenu (texte visible + JSON-LD, sans scripts ni styles :
//    un simple changement de CSS ne compte pas).
// 3. Compare avec l'état du dernier envoi (--state fichier.json) et n'envoie que les pages
//    nouvelles ou modifiées. Sans état précédent, tout le sitemap est envoyé.
//
//   node scripts/indexnow.mjs --state .indexnow/state.json [--dry]
//
// La clé n'est pas un secret : IndexNow la vérifie en lisant /<clé>.txt sur le site.
// Google n'utilise pas IndexNow (voir docs/publier-un-evenement.md, « Moteurs de recherche »).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs, fail } from './event-lib.mjs';

const KEY = 'da30eb6cd2a1b261cf6a8aec1604d313';
const HOST = 'www.hoppymusic.fr';
const ORIGIN = `https://${HOST}`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const args = parseArgs(process.argv.slice(2));
const statePath = typeof args.state === 'string' ? args.state : null;

async function get(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'hoppymusic-indexnow' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

function fingerprint(html) {
  const ld = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1].trim());
  const text = html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(text).update('\0').update(ld.join('\n')).digest('hex').slice(0, 16);
}

// La clé doit être servie par le site, sinon IndexNow rejette l'envoi (403).
const served = (await get(`${ORIGIN}/${KEY}.txt`).catch(e => fail(`Fichier clé introuvable en ligne : ${e.message}`))).trim();
if (served !== KEY) fail(`Le fichier ${ORIGIN}/${KEY}.txt ne contient pas la clé attendue.`);

const xml = await get(`${ORIGIN}/sitemap.xml`);
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
if (!urls.length) fail('Sitemap vide.');

const previous = statePath && existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : null;
const current = {};
const changed = [];
for (const url of urls) {
  current[url] = fingerprint(await get(url));
  if (!previous || previous[url] !== current[url]) changed.push(url);
}

console.log(previous ? `${changed.length} page(s) modifiée(s) sur ${urls.length}.` : `Pas d'état précédent : envoi des ${urls.length} pages du sitemap.`);
for (const u of changed) console.log(`  ${u}`);

if (changed.length && !args.dry) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${ORIGIN}/${KEY}.txt`, urlList: changed }),
  });
  // 200 : reçu ; 202 : reçu, clé en cours de vérification. Le reste est une erreur.
  if (res.status !== 200 && res.status !== 202) fail(`IndexNow a répondu HTTP ${res.status} : ${await res.text()}`);
  console.log(`IndexNow : HTTP ${res.status}, ${changed.length} URL envoyée(s).`);
} else if (args.dry) {
  console.log('--dry : rien envoyé.');
}

// L'état n'est enregistré qu'après un envoi accepté : en cas d'échec, le prochain déploiement renverra tout.
if (statePath && !args.dry) {
  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(statePath, JSON.stringify(current, null, 2) + '\n');
}
