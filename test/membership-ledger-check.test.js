'use strict';
const assert = require('node:assert');
const { validateMembershipLedgerPolicy, deriveMembershipFromLedger } =
  require('../src/lib/membership_ledger_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const ev = (seq, type, tier, effectiveAt, periodEnd, extra = {}) =>
  ({ seq, eventId: 'e' + seq, type, tier, effectiveAt, periodEnd, source: 'shop', ...extra });
const act = ev(1, 'activate', 'entry', '2026-12-24T00:00:00Z', '2027-01-24T00:00:00Z');
const run = (events, asOf = '2026-12-25T00:00:00Z', extra = {}) =>
  deriveMembershipFromLedger({ memberId: 'u1', events, asOf, ...extra });

t('policy clean', () => assert.strictEqual(validateMembershipLedgerPolicy({}).ok, true));
t('policy rejects mutable row backdate immediate downgrade', () => {
  const r = validateMembershipLedgerPolicy({ mutableStateRow: true, backdateEvents: true, immediateDowngrade: true });
  assert.strictEqual(r.errors.length, 3);
});
t('empty ledger is free basic on', () => { const r = run([]); assert.strictEqual(r.tier, 'free'); assert.strictEqual(r.status, 'free'); assert.ok(r.switchesOn > 0); assert.strictEqual(r.price, null); });
t('activate entry auto opens switches', () => { const r = run([act]); assert.strictEqual(r.tier, 'entry'); assert.strictEqual(r.status, 'active'); assert.ok(r.switchesOn > run([]).switchesOn); });
t('future event pending not applied', () => { const r = run([act], '2026-12-23T00:00:00Z'); assert.strictEqual(r.tier, 'free'); assert.deepStrictEqual(r.futureEvents, ['e1']); });
t('duplicate event id rejected', () => assert.strictEqual(run([act, { ...act, seq: 2 }]).reason, 'duplicate_event_id'));
t('seq and backdate rejected', () => {
  assert.strictEqual(run([{ ...act, seq: 0 }]).reason, 'seq_not_increasing');
  const up = ev(2, 'upgrade', 'medium', '2026-12-23T00:00:00Z', '2027-01-24T00:00:00Z');
  assert.strictEqual(run([act, up]).reason, 'event_backdated');
});
t('market source rejected shop only', () => assert.strictEqual(run([{ ...act, source: 'market' }]).reason, 'buy_at_shop_never_market'));
t('amount and credential fields rejected', () => {
  assert.strictEqual(run([{ ...act, amountCents: 1500 }]).reason, 'forbidden_field_rejected');
  assert.strictEqual(run([act], '2026-12-25T00:00:00Z', { token: 'x' }).reason, 'forbidden_field_rejected');
});
t('activate while active rejected', () => assert.strictEqual(run([act, ev(2, 'activate', 'medium', '2026-12-25T00:00:00Z', '2027-02-01T00:00:00Z')]).reason, 'already_active_use_upgrade_or_renew'));
t('upgrade immediate higher only period not shortened', () => {
  const r = run([act, ev(2, 'upgrade', 'advanced', '2026-12-25T00:00:00Z', '2027-01-24T00:00:00Z')]);
  assert.strictEqual(r.tier, 'advanced');
  assert.strictEqual(run([act, ev(2, 'upgrade', 'free', '2026-12-25T00:00:00Z', '2027-01-24T00:00:00Z')]).reason, 'upgrade_must_be_higher');
  assert.strictEqual(run([act, ev(2, 'upgrade', 'medium', '2026-12-25T00:00:00Z', '2027-01-01T00:00:00Z')]).reason, 'upgrade_period_not_shortened');
});
t('downgrade scheduled keeps paid tier till period end', () => {
  const evs = [ev(1, 'activate', 'advanced', '2026-12-24T00:00:00Z', '2027-01-24T00:00:00Z'),
    ev(2, 'downgrade_scheduled', 'entry', '2026-12-25T00:00:00Z', undefined)];
  const before = run(evs, '2027-01-01T00:00:00Z');
  assert.strictEqual(before.tier, 'advanced'); assert.strictEqual(before.pendingTier, 'entry');
  const after = run(evs, '2027-01-25T00:00:00Z');
  assert.strictEqual(after.tier, 'entry'); assert.strictEqual(after.pendingApplied, 'entry');
});
t('cancel keeps period then expires data retained', () => {
  const evs = [act, ev(2, 'cancel_scheduled', 'entry', '2026-12-25T00:00:00Z', undefined)];
  assert.strictEqual(run(evs, '2027-01-01T00:00:00Z').tier, 'entry');
  const r = run(evs, '2027-01-25T00:00:00Z');
  assert.strictEqual(r.tier, 'free'); assert.strictEqual(r.status, 'expired'); assert.strictEqual(r.dataRetained, true);
});
t('no renew event means expiry despite autoRenew wish', () => {
  const r = run([act], '2027-02-01T00:00:00Z');
  assert.strictEqual(r.status, 'expired'); assert.strictEqual(r.autoRenew, false);
});
t('renew extends same tier only', () => {
  const r = run([act, ev(2, 'renew', 'entry', '2027-01-20T00:00:00Z', '2027-02-24T00:00:00Z')], '2027-02-01T00:00:00Z');
  assert.strictEqual(r.tier, 'entry'); assert.strictEqual(r.status, 'active');
  assert.strictEqual(run([act, ev(2, 'renew', 'medium', '2026-12-25T00:00:00Z', '2027-02-24T00:00:00Z')]).reason, 'renew_same_tier_only');
});
t('expire event system only not before period end', () => {
  const early = ev(2, 'expire', 'free', '2026-12-25T00:00:00Z', undefined, { source: 'system_expiry' });
  assert.strictEqual(run([act, early]).reason, 'expire_before_period_end');
  const byShop = ev(2, 'expire', 'free', '2027-01-25T00:00:00Z', undefined);
  assert.strictEqual(run([act, byShop], '2027-01-26T00:00:00Z').reason, 'expiry_by_system_only');
});
t('reactivate after expiry', () => {
  const evs = [act,
    ev(2, 'expire', 'free', '2027-01-24T00:00:00Z', undefined, { source: 'system_expiry' }),
    ev(3, 'reactivate', 'medium', '2027-02-01T00:00:00Z', '2027-03-01T00:00:00Z')];
  const r = run(evs, '2027-02-02T00:00:00Z');
  assert.strictEqual(r.tier, 'medium'); assert.strictEqual(r.appliedEvents, 3);
});
t('reserved off still counted not opened by tier', () => {
  const r = run([ev(1, 'activate', 'advanced', '2026-12-24T00:00:00Z', '2027-01-24T00:00:00Z')]);
  assert.ok(r.reservedOffCount >= 1); assert.strictEqual(r.sellable, 0); assert.strictEqual(r.charge, 0);
});
console.log(n + '/18 pass');
