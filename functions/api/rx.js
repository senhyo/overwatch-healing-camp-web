import { MAX_RX_BYTES, utcDay, rlKey, rlgKey, rateDecision } from './_lib.js';

function json(obj, status) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}

export async function onRequestPost({ request, env }) {
  const kv = env.OWHC_KV;

  const bodyText = await request.text();
  if (bodyText.length > MAX_RX_BYTES) return json({ error: '요청이 너무 큽니다.' }, 413);

  let payload;
  try { payload = JSON.parse(bodyText); } catch { return json({ error: '잘못된 요청입니다.' }, 400); }
  if (!payload || !Array.isArray(payload.messages)) return json({ error: '잘못된 요청입니다.' }, 400);

  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const day = utcDay(new Date());
  const ipCount = parseInt((await kv.get(rlKey(ip, day))) || '0', 10);
  const globalCount = parseInt((await kv.get(rlgKey(day))) || '0', 10);

  const decision = rateDecision(ipCount, globalCount);
  if (!decision.ok) {
    const msg = decision.reason === 'ip'
      ? '오늘 사용 한도(20회)를 초과했어요. 내일 다시 시도해 주세요.'
      : '지금 전체 사용량이 많아요. 잠시 후 다시 시도해 주세요.';
    return json({ error: msg }, 429);
  }

  await kv.put(rlKey(ip, day), String(ipCount + 1), { expirationTtl: 172800 });
  await kv.put(rlgKey(day), String(globalCount + 1), { expirationTtl: 172800 });

  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + env.OPENAI_API_KEY,
    },
    body: JSON.stringify({
      model: 'gpt-4o', // 서버 고정 — 비용 통제
      messages: payload.messages,
      temperature: typeof payload.temperature === 'number' ? payload.temperature : 0.7,
      response_format: payload.response_format || { type: 'json_object' },
    }),
  });

  const text = await upstream.text();
  return new Response(text, { status: upstream.status, headers: { 'Content-Type': 'application/json' } });
}
