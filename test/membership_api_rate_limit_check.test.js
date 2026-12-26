'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateRateLimitPolicy, checkApiRateLimit } =
  require('../scripts/membership_api_rate_limit_check.js');

const base = () => ({ tier: 'entry',
  endpointClass: 'standard', usedInWindow: 10 });

test('standard allowed, remaining derived, honest flags', () => {
  const r = checkApiRateLimit(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'allowed');
  assert.equal(r.limit, 300);
  assert.equal(r.remaining, 290);
  assert.equal(r.limitsIsDraft, true);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.rateLimitEnforced, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});

test('free tier never zero, throttled says retry-after', () => {
  const r = checkApiRateLimit({ tier: 'free',
    endpointClass: 'standard', usedInWindow: 60,
    secondsUntilReset: 17 });
  assert.equal(r.decision, 'throttled_retry_after');
  assert.equal(r.allowed, false);
  assert.equal(r.retryAfterSeconds, 17);
  assert.equal(r.upgradeHint, 'shop_upgrade_tier');
  const top = checkApiRateLimit({ tier: 'advanced',
    endpointClass: 'standard', usedInWindow: 3000 });
  assert.equal(top.upgradeHint, null);
});

test('essential never tier-throttled, abuse cap only', () => {
  const r = checkApiRateLimit({ tier: 'free',
    endpointClass: 'security', usedInWindow: 500 });
  assert.equal(r.decision, 'allowed_essential');
  assert.equal(r.allowed, true);
  const capped = checkApiRateLimit({ tier: 'free',
    endpointClass: 'billing', usedInWindow: 600,
    secondsUntilReset: 5 });
  assert.equal(capped.decision, 'throttled_abuse_cap_only');
  assert.equal(capped.retryAfterSeconds, 5);
});

test('heavy limit derived pct, at least one', () => {
  const r = checkApiRateLimit({ tier: 'medium',
    endpointClass: 'heavy', usedInWindow: 99 });
  assert.equal(r.limit, 100);
  assert.equal(r.remaining, 1);
  const host = checkApiRateLimit({ tier: 'free',
    endpointClass: 'heavy', usedInWindow: 0,
    policy: { limits: { free: 5 }, heavyPct: 1 } });
  assert.equal(host.limit, 1);
  assert.equal(host.limitsIsDraft, false);
});

test('byo key not counted against platform quota', () => {
  const r = checkApiRateLimit({ ...base(),
    usedInWindow: 99999, requestSource: 'byo_key' });
  assert.equal(r.decision, 'allowed_byo_key_not_counted');
  assert.equal(r.counted, false);
  assert.equal(checkApiRateLimit({ ...base(),
    requestSource: 'other' }).reason,
    'unknown_request_source');
});

test('policy rejects silent drop and pay-to-bypass', () => {
  const p = validateRateLimitPolicy({ silentDrop: true,
    payToBypassEssential: true, zeroFreeTier: true,
    countByoKeyAgainstPlatform: true, sellRateData: true });
  assert.equal(p.ok, false);
  assert.equal(p.errors.length, 5);
});

test('host limits configurable but monotonic, free nonzero', () => {
  const ok = validateRateLimitPolicy(
    { limits: { free: 10, entry: 10 } });
  assert.equal(ok.ok, true);
  const bad = validateRateLimitPolicy(
    { limits: { free: 500, entry: 100 } });
  assert.equal(bad.ok, false);
  assert.equal(validateRateLimitPolicy(
    { limits: { free: 0 } }).ok, false);
  assert.equal(validateRateLimitPolicy(
    { limits: { vip: 10 } }).ok, false);
});

test('declared remaining derived, mismatch stops', () => {
  const r = checkApiRateLimit(
    { ...base(), declaredRemaining: 291 });
  assert.equal(r.reason, 'declared_remaining_mismatch');
  assert.equal(r.derived, 290);
});

test('matrix social never an endpoint class', () => {
  const r = checkApiRateLimit({ ...base(),
    endpointClass: 'matrix_social' });
  assert.equal(r.reason,
    'matrix_social_off_reserved_never_rated');
});

test('unknown tier/class and bad counts stop', () => {
  assert.equal(checkApiRateLimit({ ...base(), tier: 'vip' })
    .reason, 'unknown_tier');
  assert.equal(checkApiRateLimit({ ...base(),
    endpointClass: 'chat' }).reason, 'unknown_endpoint_class');
  assert.equal(checkApiRateLimit({ ...base(),
    usedInWindow: -1 }).reason,
    'used_in_window_non_negative_integer');
  assert.equal(checkApiRateLimit({ ...base(),
    usedInWindow: true }).reason,
    'used_in_window_non_negative_integer');
  assert.equal(checkApiRateLimit({ ...base(),
    secondsUntilReset: 61 }).reason,
    'seconds_until_reset_within_window');
});

test('credential fields rejected, name only', () => {
  const r = checkApiRateLimit({ ...base(),
    nested: { apiKey: 'x' } });
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
