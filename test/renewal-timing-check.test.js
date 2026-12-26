'use strict';
const assert = require('node:assert');
const { validateRenewalTimingPolicy, deriveRenewalTiming } =
  require('../src/lib/renewal_timing_check.js');
let n = 0;
function t(name, fn) { fn(); n++; console.log('ok -', name); }
const on = { masterSwitchOn: true, tier: 'medium' };

t('>7 quiet closed no remind', () => {
  const r = deriveRenewalTiming({ ...on, daysUntilExpiry: 30 });
  assert.strictEqual(r.stage, 'quiet');
  assert.strictEqual(r.entryVisible, false);
  assert.strictEqual(r.aiRemind, false);
});
t('7 remind and entry open together', () => {
  const r = deriveRenewalTiming({ ...on, daysUntilExpiry: 7 });
  assert.strictEqual(r.stage, 'remind_open_7');
  assert.strictEqual(r.entryVisible, true);
  assert.strictEqual(r.aiRemind, true);
});
t('7 stage reminded once only', () => {
  const r = deriveRenewalTiming({ ...on, daysUntilExpiry: 5,
    reminder: { lastStageReminded: 'remind_open_7' } });
  assert.strictEqual(r.aiRemind, false);
  assert.strictEqual(r.entryVisible, true);
});
t('3 entry already open since 7, no 3-day stage', () => {
  const r = deriveRenewalTiming({ ...on, daysUntilExpiry: 3 });
  assert.strictEqual(r.stage, 'remind_open_7');
  assert.strictEqual(r.entryVisible, true);
  assert.strictEqual(r.aiRemind, true);
  assert.strictEqual(r.destination, 'shop');
});
t('0 expiry entry open remind', () => {
  const r = deriveRenewalTiming({ ...on, daysUntilExpiry: 0 });
  assert.strictEqual(r.stage, 'expiry_0');
  assert.strictEqual(r.entryVisible, true);
  assert.strictEqual(r.aiRemind, true);
});
t('expired daily max once closable', () => {
  const a = deriveRenewalTiming({ ...on, daysUntilExpiry: -2 });
  assert.strictEqual(a.aiRemind, true);
  const b = deriveRenewalTiming({ ...on, daysUntilExpiry: -2,
    reminder: { remindedToday: true } });
  assert.strictEqual(b.aiRemind, false);
  assert.strictEqual(b.entryVisible, true);
});
t('master off overrides expiry', () => {
  const r = deriveRenewalTiming({ tier: 'medium', masterSwitchOn: false,
    daysUntilExpiry: 0 });
  assert.strictEqual(r.entryVisible, false);
  assert.strictEqual(r.aiRemind, false);
  assert.strictEqual(r.reason, 'master_switch_off');
});
t('auto renew ok quiet, failed falls back', () => {
  const ok = deriveRenewalTiming({ ...on, daysUntilExpiry: 2,
    autoRenew: { enabled: true, paymentOk: true } });
  assert.strictEqual(ok.entryVisible, false);
  assert.strictEqual(ok.aiRemind, false);
  const bad = deriveRenewalTiming({ ...on, daysUntilExpiry: 2,
    autoRenew: { enabled: true, paymentOk: false } });
  assert.strictEqual(bad.entryVisible, true);
});
t('closed today / opt out / low mood no sell', () => {
  for (const extra of [{ reminder: { closedToday: true } },
    { reminder: { userOptOut: true } }, { context: { lowMood: true } },
    { context: { crisis: true } }, { context: { midChat: true } }]) {
    const r = deriveRenewalTiming({ ...on, daysUntilExpiry: 1, ...extra });
    assert.strictEqual(r.aiRemind, false);
    assert.strictEqual(r.entryVisible, true);
  }
});
t('admin and free no renewal', () => {
  assert.strictEqual(deriveRenewalTiming({ ...on, isAdmin: true,
    daysUntilExpiry: 0 }).stage, 'none');
  assert.strictEqual(deriveRenewalTiming({ masterSwitchOn: true,
    tier: 'free', daysUntilExpiry: 0 }).stage, 'none');
});
t('policy pins 7/0 together and rejects nagging', () => {
  assert.strictEqual(validateRenewalTimingPolicy({}).ok, true);
  for (const p of [{ earlyRemindDays: 14 }, { entryOpenDays: 3 },
    { remindAndOpenSeparate: true },
    { entryStaysOpenAfterPurchase: true }, { entryNeverReopens: true },
    { remindMoreThanOnceDaily: true }, { sellInCrisis: true },
    { overrideMasterSwitch: true }, { renewAtMarket: true },
    { deleteDataOnExpiry: true }, { price: 9 }]) {
    assert.strictEqual(validateRenewalTimingPolicy(p).ok, false);
  }
});
t('credential rejected, bad days, price null', () => {
  assert.strictEqual(deriveRenewalTiming({ ...on, daysUntilExpiry: 3,
    apiKey: 'x' }).ok, false);
  assert.strictEqual(deriveRenewalTiming({ ...on,
    daysUntilExpiry: 2.5 }).ok, false);
  const r = deriveRenewalTiming({ ...on, daysUntilExpiry: 3 });
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.purchasable, false);
  assert.strictEqual(r.sellable, 0);
});
console.log(n + '/12 pass');
