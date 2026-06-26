import { sanitizeEvent, evKey, utcDay } from './_lib.js';

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return new Response(null, { status: 204 }); }
  const ev = sanitizeEvent(body);
  if (!ev) return new Response(null, { status: 204 });

  const key = evKey(ev.e, ev.v, utcDay(new Date()));
  const cur = parseInt((await env.OWHC_KV.get(key)) || '0', 10);
  await env.OWHC_KV.put(key, String(cur + 1), { expirationTtl: 60 * 60 * 24 * 90 });
  return new Response(null, { status: 204 });
}
