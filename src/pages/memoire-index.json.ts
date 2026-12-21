import type { APIRoute } from 'astro';
import { memoireIndex } from '../lib/memoire';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(memoireIndex('fr')), { headers: { 'Content-Type': 'application/json' } });
