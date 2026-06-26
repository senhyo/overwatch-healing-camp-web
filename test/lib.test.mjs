import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RX_LIMITS, utcDay, rlKey, rlgKey, evKey,
  rateDecision, sanitizeEvent, buildStats
} from '../functions/api/_lib.js';

test('utcDay formats YYYYMMDD in UTC', () => {
  assert.equal(utcDay(new Date('2026-06-26T15:00:00Z')), '20260626');
});

test('key builders', () => {
  assert.equal(rlKey('1.2.3.4', '20260626'), 'rl:1.2.3.4:20260626');
  assert.equal(rlgKey('20260626'), 'rlg:20260626');
  assert.equal(evKey('rx_used', '', '20260626'), 'ev:rx_used:20260626');
  assert.equal(evKey('tab_open', 'lookup', '20260626'), 'ev:tab_open:lookup:20260626');
});

test('rateDecision allows under limits', () => {
  assert.deepEqual(rateDecision(0, 0), { ok: true });
  assert.deepEqual(rateDecision(19, 999), { ok: true });
});

test('rateDecision blocks per-ip at limit', () => {
  const d = rateDecision(20, 0);
  assert.equal(d.ok, false); assert.equal(d.reason, 'ip'); assert.equal(d.status, 429);
});

test('rateDecision global limit takes precedence', () => {
  const d = rateDecision(20, 1000);
  assert.equal(d.ok, false); assert.equal(d.reason, 'global');
});

test('sanitizeEvent accepts whitelisted, sanitizes v', () => {
  assert.deepEqual(sanitizeEvent({ e: 'rx_used' }), { e: 'rx_used', v: '' });
  assert.deepEqual(sanitizeEvent({ e: 'tab_open', v: 'lookup' }), { e: 'tab_open', v: 'lookup' });
  assert.equal(sanitizeEvent({ e: 'tab_open', v: 'a;b<c'.repeat(20) }).v.length <= 40, true);
});

test('sanitizeEvent rejects unknown / malformed', () => {
  assert.equal(sanitizeEvent({ e: 'evil' }), null);
  assert.equal(sanitizeEvent({}), null);
  assert.equal(sanitizeEvent(null), null);
});

test('buildStats groups by metric and day', () => {
  const out = buildStats([
    { name: 'ev:rx_used:20260626', value: 12 },
    { name: 'ev:rx_used:20260627', value: 3 },
    { name: 'ev:tab_open:lookup:20260626', value: 50 },
  ]);
  assert.deepEqual(out, {
    rx_used: { '20260626': 12, '20260627': 3 },
    'tab_open:lookup': { '20260626': 50 },
  });
});
