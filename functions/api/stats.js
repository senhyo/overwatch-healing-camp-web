import { buildStats } from './_lib.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (url.searchParams.get('token') !== env.ADMIN_TOKEN) {
    return new Response('unauthorized', { status: 401 });
  }
  const list = await env.OWHC_KV.list({ prefix: 'ev:' });
  const entries = [];
  for (const k of list.keys) {
    entries.push({ name: k.name, value: parseInt((await env.OWHC_KV.get(k.name)) || '0', 10) });
  }
  return new Response(JSON.stringify(buildStats(entries), null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}
