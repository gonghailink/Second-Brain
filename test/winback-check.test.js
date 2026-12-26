'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkWinbackInvite, checkWinbackReturn,
  checkWinbackOptOut } = require('../src/lib/winback_check.js');

const base = { userId: 'u1', currentTier: 'free',
  previousPaidTier: 'medium', daysSinceExpiry: 3,
  invitesSent: 0, marketingOptOut: false };

test('expired paid user can be invited to shop', () => {
  const r = checkWinbackInvite(base);
  assert.equal(r.ok, true); assert.equal(r.destination, 'shop');
  assert.equal(r.price, null); assert.equal(r.charge, 0);
  assert.equal(r.targetTier, 'medium');
});
test('still paid not invited', () => {
  assert.equal(checkWinbackInvite({ ...base, currentTier: 'entry' }).ok, false);
});
test('never paid not winback', () => {
  assert.equal(checkWinbackInvite({ ...base, previousPaidTier: 'free' }).ok, false);
});
test('opted out never invited', () => {
  const r = checkWinbackInvite({ ...base, marketingOptOut: true });
  assert.equal(r.reason, 'opted_out_never_invite');
});
test('window closed after 30d default', () => {
  assert.equal(checkWinbackInvite({ ...base, daysSinceExpiry: 31 }).ok, false);
  assert.equal(checkWinbackInvite({ ...base, daysSinceExpiry: 30 }).ok, true);
});
test('invite cap default 2', () => {
  assert.equal(checkWinbackInvite({ ...base, invitesSent: 2,
    daysSinceLastInvite: 10 }).ok, false);
});
test('min gap 7d enforced', () => {
  assert.equal(checkWinbackInvite({ ...base, invitesSent: 1,
    daysSinceLastInvite: 6 }).ok, false);
  assert.equal(checkWinbackInvite({ ...base, invitesSent: 1,
    daysSinceLastInvite: 7 }).ok, true);
});
test('dark patterns rejected', () => {
  for (const f of ['countdown', 'shame', 'hidden_optout']) {
    assert.equal(checkWinbackInvite({ ...base, copyFlags: [f] }).ok, false);
  }
});
test('policy configurable bounded', () => {
  assert.equal(checkWinbackInvite({ ...base, daysSinceExpiry: 40,
    policy: { windowDays: 60 } }).ok, true);
  assert.equal(checkWinbackInvite({ ...base,
    policy: { maxInvites: 99 } }).ok, false);
  assert.equal(checkWinbackInvite({ ...base,
    policy: { windowDays: 5, maxInvites: 3, minGapDays: 7 } }).ok, false);
});
test('credential field rejected not echoed', () => {
  const r = checkWinbackInvite({ ...base, nested: { apiKey: 'x' } });
  assert.equal(r.ok, false); assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
test('return requires payment confirmed and order', () => {
  assert.equal(checkWinbackReturn({ userId: 'u1', targetTier: 'medium',
    paymentConfirmed: false, orderId: 'o1' }).ok, false);
  assert.equal(checkWinbackReturn({ userId: 'u1', targetTier: 'medium',
    paymentConfirmed: true }).ok, false);
});
test('return opens switches manualSteps 0 matrix locked', () => {
  const r = checkWinbackReturn({ userId: 'u1', targetTier: 'advanced',
    paymentConfirmed: true, orderId: 'o1' });
  assert.equal(r.ok, true); assert.equal(r.manualSteps, 0);
  assert.equal(r.matrixUnlocked, false); assert.equal(r.dataRetained, true);
});
test('opt out one click permanent', () => {
  const r = checkWinbackOptOut({ userId: 'u1' });
  assert.equal(r.ok, true); assert.equal(r.neverInviteAgain, true);
});
test('invalid inputs stop', () => {
  assert.equal(checkWinbackInvite(null).ok, false);
  assert.equal(checkWinbackInvite({ ...base, daysSinceExpiry: -1 }).ok, false);
  assert.equal(checkWinbackInvite({ ...base, invitesSent: 1.5 }).ok, false);
});
