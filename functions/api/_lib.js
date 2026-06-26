export const RX_LIMITS = { perIpPerDay: 20, globalPerDay: 1000 };
export const MAX_RX_BYTES = 16384;
export const ALLOWED_EVENTS = new Set(['tab_open', 'rx_used', 'mbti_done', 'lookup_run']);

export function utcDay(date) {
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}
export function rlKey(ip, day) { return `rl:${ip}:${day}`; }
export function rlgKey(day) { return `rlg:${day}`; }
export function evKey(e, v, day) { return v ? `ev:${e}:${v}:${day}` : `ev:${e}:${day}`; }

export function rateDecision(ipCount, globalCount, limits = RX_LIMITS) {
  if (globalCount >= limits.globalPerDay) return { ok: false, status: 429, reason: 'global' };
  if (ipCount >= limits.perIpPerDay) return { ok: false, status: 429, reason: 'ip' };
  return { ok: true };
}

export function sanitizeEvent(body) {
  if (!body || typeof body.e !== 'string' || !ALLOWED_EVENTS.has(body.e)) return null;
  const v = typeof body.v === 'string'
    ? body.v.slice(0, 40).replace(/[^a-zA-Z0-9_-]/g, '')
    : '';
  return { e: body.e, v };
}

export function buildStats(entries) {
  const out = {};
  for (const { name, value } of entries) {
    const parts = name.split(':');       // ['ev', e, (v?), day]
    const day = parts[parts.length - 1];
    const metric = parts.slice(1, -1).join(':');
    (out[metric] ||= {})[day] = value;
  }
  return out;
}
