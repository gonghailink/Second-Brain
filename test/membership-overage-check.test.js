'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipOverage, validateOveragePolicy } =
  require('../src/lib/membership_overage_check.js');
function over(overrides = {}) {
  // medium 付费，配额100+加购50，用了180 => 超额30，单价宿主下发10分
  return { userId: 'u1', currentTier: 'medium',
    membershipSource: 'paid', overageKind: 'storage',
    quotaAmount: 100, addonAllowance: 50, usedAmount: 180,
    unitPriceCents: 10, consentCapCents: 1000,
    overageConsentAt: '2026-12-01T00:00:00+08:00',
    overageConsentKind: 'storage', warningsSentPct: [80, 100],
    phase: 'estimate',
    requestedAt: '2026-12-25T00:00:00+08:00',
    periodStartAt: '2026-12-01T00:00:00+08:00',
    periodEndAt: '2027-01-01T00:00:00+08:00',
    periodId: 'p-2026-12', ...overrides };
}
test('within quota incl addon allowance: no overage', () => {
  const r = checkMembershipOverage(over({ usedAmount: 150 }));
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'within_quota_no_overage');
  assert.equal(r.derivedOverage, 0); assert.equal(r.charge, 0);
});
test('estimate only mid-period, derived amount and headroom', () => {
  const r = checkMembershipOverage(over());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'overage_estimate_only');
  assert.equal(r.derivedOverage, 30);
  assert.equal(r.estimatedAmountCents, 300);
  assert.equal(r.capHeadroomCents, 700);
  assert.equal(r.overageCharged, false);
  assert.equal(r.dataRetained, true);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.destination, 'shop');
});
test('declared overage/amount mismatch gives derived values', () => {
  let r = checkMembershipOverage(over({ declaredOverage: 80 }));
  assert.equal(r.ok, false); assert.equal(r.derivedOverage, 30);
  r = checkMembershipOverage(over({ declaredAmountCents: 999 }));
  assert.equal(r.ok, false); assert.equal(r.derivedAmountCents, 300);
});
test('free/admin/trial never billed, hard stop data retained', () => {
  for (const patch of [{ currentTier: 'free' }, { isAdmin: true },
      { membershipSource: 'trial' }, { membershipSource: 'gift' },
      { membershipSource: 'admin_grant' }]) {
    const r = checkMembershipOverage(over(patch));
    assert.equal(r.ok, false, JSON.stringify(patch));
    assert.equal(r.dataRetained, true);
    assert.equal(r.overageCharged, false);
  }
});
test('no prior consent / wrong kind / no cap: hard stop', () => {
  for (const patch of [{ overageConsentAt: undefined },
      { overageConsentAt: '2026-12-26T00:00:00+08:00' },
      { overageConsentKind: 'compute' },
      { consentCapCents: undefined }, { consentCapCents: 0 }]) {
    const r = checkMembershipOverage(over(patch));
    assert.equal(r.ok, false, JSON.stringify(patch));
    assert.equal(r.hardStop, true);
  }
});
test('amount over consent cap stops, never silently exceeds', () => {
  const r = checkMembershipOverage(over({ consentCapCents: 299 }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'overage_cap_exceeded_hard_stop');
  assert.equal(r.derivedAmountCents, 300);
});
test('no 80/100 warnings: no retroactive charge', () => {
  for (const w of [[], [80], [100], [50, 100]]) {
    const r = checkMembershipOverage(over({ warningsSentPct: w }));
    assert.equal(r.ok, false, JSON.stringify(w));
    assert.equal(r.hardStop, true);
  }
  // 宿主把首警线配到 50 后 [50,100] 合法
  const r = checkMembershipOverage(over({
    warningsSentPct: [50, 100], policy: { warnAtPct: 50 } }));
  assert.equal(r.ok, true);
});
test('final only after period end, dispute window pauses collection', () => {
  let r = checkMembershipOverage(over({ phase: 'final' }));
  assert.equal(r.ok, false);
  r = checkMembershipOverage(over({ phase: 'final',
    requestedAt: '2027-01-02T00:00:00+08:00' }));
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_finalize_overage');
  assert.equal(r.amountCents, 300);
  assert.equal(r.disputeDays, 14);
  assert.equal(r.disputePausesCollection, true);
  assert.equal(r.tierUnchanged, true);
});
test('final idempotent per period+kind, reuse with diff amount stops', () => {
  const base = { phase: 'final',
    requestedAt: '2027-01-02T00:00:00+08:00',
    previousFinal: { periodId: 'p-2026-12', overageKind: 'storage',
      amountCents: 300 } };
  let r = checkMembershipOverage(over(base));
  assert.equal(r.ok, true); assert.equal(r.decision, 'already_finalized');
  r = checkMembershipOverage(over({ ...base,
    previousFinal: { ...base.previousFinal, amountCents: 301 } }));
  assert.equal(r.ok, false);
});
test('policy forbids silent/free/uncapped/delete/unlock/retroactive', () => {
  for (const p of [{ silentMeteredCharge: true },
      { billFreeTier: true }, { uncappedOverage: true },
      { deleteDataOnOverage: true }, { overageUnlocksFeatures: true },
      { retroactiveWithoutWarning: true }, { warnAtPct: 10 },
      { disputeDays: 0 }, { disputeDays: 91 }]) {
    assert.equal(validateOveragePolicy(p).ok, false, JSON.stringify(p));
  }
  assert.equal(validateOveragePolicy({}).ok, true);
});
test('venue, credentials, bad amounts and timestamps rejected', () => {
  assert.equal(checkMembershipOverage(over({ venue: 'market' })).ok, false);
  const r = checkMembershipOverage(over({ nested: { apiKey: 'x' } }));
  assert.equal(r.ok, false); assert.equal(r.field, 'apiKey');
  assert.equal(checkMembershipOverage(over({ usedAmount: -1 })).ok, false);
  assert.equal(checkMembershipOverage(over({ usedAmount: 1.5 })).ok, false);
  assert.equal(checkMembershipOverage(over({
    requestedAt: '2026-12-25' })).ok, false);
  assert.equal(checkMembershipOverage(over({
    overageKind: 'bandwidth' })).ok, false);
});
