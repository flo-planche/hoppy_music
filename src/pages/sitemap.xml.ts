// /sitemap.xml, généré au build depuis les données (src/lib/technical.mjs).
import type { APIRoute } from 'astro';
import { getSite } from '../lib/data.mjs';
import { sitemap } from '../lib/technical.mjs';

export const GET: APIRoute = () =>
  new Response(sitemap(getSite()), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
