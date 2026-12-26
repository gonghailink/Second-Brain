'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAuditLogPolicy, checkAuditLog } =
  require('../scripts/membership_audit_log_check.js');
const base = { tier: 'free', ownerId: 'u1', requesterId: 'u1' };

test('free tier basic security events free, draft 30d', () => {
  const r = checkAuditLog({ ...base });
  assert.equal(r.ok, true);
  assert.equal(r.basicSecurityFree, true);
  assert.equal(r.essentialIncluded, true);
  assert.equal(r.retentionDays, 30);
  assert.equal(r.retentionIsDraft, true);
  assert.equal(r.effectiveDays, 30);
  assert.equal(r.truncated, false);
  assert.equal(r.charge, 0);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.auditLogDelivered, false);
});
test('retention draft rises with tier, admin advanced', () => {
  assert.equal(checkAuditLog({ ...base, tier: 'entry' })
    .retentionDays, 90);
  assert.equal(checkAuditLog({ ...base, tier: 'medium' })
    .retentionDays, 365);
  assert.equal(checkAuditLog({ ...base, tier: 'advanced' })
    .retentionDays, 730);
  assert.equal(checkAuditLog({ ...base, isAdmin: true })
    .retentionDays, 730);
});
test('host retention configurable, shrink with tier rejected', () => {
  const r = checkAuditLog({ ...base, policy: {
    retentionDaysByTier: { free: 60 } } });
  assert.equal(r.retentionDays, 60);
  assert.equal(r.retentionIsDraft, false);
  assert.equal(validateAuditLogPolicy({ retentionDaysByTier:
    { entry: 10 } }).ok, false);
  assert.equal(validateAuditLogPolicy({ retentionDaysByTier:
    { free: 3 } }).ok, false);
  assert.equal(validateAuditLogPolicy({ retentionDaysByTier:
    { vip: 60 } }).ok, false);
});
test('over-retention request truncated with notice, derived', () => {
  const r = checkAuditLog({ ...base, requestedDays: 365 });
  assert.equal(r.effectiveDays, 30);
  assert.equal(r.truncated, true);
  assert.equal(r.truncationNoticeRequired, true);
  const bad = checkAuditLog({ ...base, requestedDays: 365,
    declaredEffectiveDays: 365 });
  assert.equal(bad.ok, false);
  assert.equal(bad.derived, 30);
});
test('own log only, admin cannot view others raw', () => {
  assert.equal(checkAuditLog({ ...base,
    requesterId: 'u2' }).ok, false);
  assert.equal(checkAuditLog({ ...base, isAdmin: true,
    requesterId: 'admin' }).ok, false);
});
test('categories whitelist, no repeat, extended allowed', () => {
  const r = checkAuditLog({ ...base,
    categories: ['login', 'api_usage'] });
  assert.equal(r.ok, true);
  assert.equal(checkAuditLog({ ...base,
    categories: ['chat_content'] }).ok, false);
  assert.equal(checkAuditLog({ ...base,
    categories: ['login', 'login'] }).ok, false);
  assert.equal(checkAuditLog({ ...base,
    categories: [] }).ok, false);
});
test('raw ip never exposed', () => {
  assert.equal(checkAuditLog({ ...base,
    includeRawIp: true }).ok, false);
  assert.equal(checkAuditLog({ ...base }).ipDisplay,
    'masked_only');
});
test('policy dark patterns rejected', () => {
  for (const p of [{ paywallBasicSecurityEvents: true },
      { adminCanViewOthersRawLogs: true },
      { sellAuditData: true }, { hideSecurityEvents: true },
      { exposeRawIp: true }, { silentTruncation: true }]) {
    assert.equal(validateAuditLogPolicy(p).ok, false,
      JSON.stringify(p));
  }
});
test('venue personal center only, never market', () => {
  assert.equal(checkAuditLog({ ...base,
    venue: 'market' }).ok, false);
  assert.equal(checkAuditLog({ ...base,
    venue: 'personal_center' }).ok, true);
});
test('invalid tier and requested days stop', () => {
  assert.equal(checkAuditLog({ ...base, tier: 'vip' }).ok,
    false);
  assert.equal(checkAuditLog({ ...base,
    requestedDays: 0 }).ok, false);
  assert.equal(checkAuditLog({ ...base,
    requestedDays: 1.5 }).ok, false);
});
test('own export free all tiers', () => {
  for (const tier of ['free', 'entry', 'medium', 'advanced']) {
    assert.equal(checkAuditLog({ ...base, tier })
      .exportOwnLogFree, true);
  }
});
test('credential fields rejected without echo', () => {
  const r = checkAuditLog({ ...base,
    nested: { token: 'should-not-echo' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('should-not'),
    false);
});
