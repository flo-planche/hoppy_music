// /robots.txt, généré au build depuis les données (src/lib/technical.mjs).
import type { APIRoute } from 'astro';
import { getSite } from '../lib/data.mjs';
import { robots } from '../lib/technical.mjs';

export const GET: APIRoute = () =>
  new Response(robots(getSite()), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
