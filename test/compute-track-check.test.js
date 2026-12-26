'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/lib/compute_track_check.js');
const TODAY = '2026-12-24';
const KEY = { state: 'verified', provider: 'openai',
  fingerprint: 'fp_abc12345', lastVerifiedAt: '2026-12-20' };
const BASE = { userId: 'u1', today: TODAY, tierId: 'entry',
  keyRecord: KEY, platformBalanceTokens: 1000 };

test('双轨都可用：默认先自带 Key，不扣平台余额', () => {
  const a = C.deriveComputeAvailability(BASE);
  assert.equal(a.byo.usable, true); assert.equal(a.platform.usable, true);
  const r = C.chooseComputeTrack(BASE);
  assert.equal(r.track, 'byo_key'); assert.equal(r.billedTo, 'user_own_key');
  assert.equal(r.price, null);
});
test('没有 API Key 的用户：直接走平台轨开通使用', () => {
  const r = C.chooseComputeTrack({ ...BASE, keyRecord: null });
  assert.equal(r.track, 'platform'); assert.equal(r.switched, false);
  assert.equal(r.billedTo, 'platform_balance');
});
test('没 Key 又没余额：两条出路都明示，充值去商店不去市场', () => {
  const r = C.chooseComputeTrack({ ...BASE, keyRecord: null,
    platformBalanceTokens: 0, autoFallbackConsent: true });
  assert.equal(r.usable, false); assert.equal(r.options.length, 2);
  assert.equal(r.options[0].action, 'connect_key_in_my_brain');
  assert.equal(r.options[1].action, 'topup_at_shop');
  assert.equal(r.options[1].where, 'shop');
});
test('自动切换须事先同意：Key 失效无同意不静默改走平台扣费', () => {
  const bad = { ...KEY, state: 'invalid' };
  const r = C.chooseComputeTrack({ ...BASE, keyRecord: bad });
  assert.equal(r.usable, false); assert.equal(r.reason, 'fallback_needs_consent');
  const ok = C.chooseComputeTrack({ ...BASE, keyRecord: bad,
    autoFallbackConsent: true });
  assert.equal(ok.track, 'platform'); assert.equal(ok.switched, true);
});
test('偏好只用自带/只用平台：不串轨', () => {
  assert.equal(C.chooseComputeTrack({ ...BASE,
    preference: 'platform_only' }).track, 'platform');
  const r = C.chooseComputeTrack({ ...BASE, keyRecord: null,
    preference: 'byo_key_only' });
  assert.equal(r.usable, false); assert.equal(r.reason, 'byo_not_usable');
});
test('两轨开关独立：关平台不误伤自带，关自带不误伤平台', () => {
  const a = C.deriveComputeAvailability({ ...BASE, platformSwitchOff: true });
  assert.equal(a.byo.usable, true); assert.equal(a.platform.usable, false);
  const b = C.deriveComputeAvailability({ ...BASE, byoSwitchOff: true });
  assert.equal(b.byo.usable, false); assert.equal(b.platform.usable, true);
});
test('平台轨档位：普通档引导商店开通会员，管理员超集可用', () => {
  const a = C.deriveComputeAvailability({ ...BASE, tierId: 'free' });
  assert.equal(a.platform.usable, false);
  assert.equal(a.platform.nextStep, 'open_membership_at_shop');
  const b = C.deriveComputeAvailability({ ...BASE, tierId: 'free', isAdmin: true });
  assert.equal(b.platform.usable, true);
  assert.equal(C.deriveComputeAvailability({ ...BASE, tierId: 'nope' }).ok, false);
});
test('预留先有余额才用电：不足明示差额去商店充值，不透支', () => {
  const ok = C.reserveCompute({ userId: 'u1', requestId: 'r1',
    balanceTokens: 1000, reservedTokens: 200, estimateTokens: 300 });
  assert.equal(ok.decision, 'reserved'); assert.equal(ok.freeAfterTokens, 500);
  const no = C.reserveCompute({ userId: 'u1', requestId: 'r2',
    balanceTokens: 1000, reservedTokens: 900, estimateTokens: 300 });
  assert.equal(no.decision, 'insufficient_balance');
  assert.equal(no.shortfallTokens, 200); assert.equal(no.where, 'shop');
  assert.equal(C.reserveCompute({ userId: 'u1', requestId: 'r3',
    balanceTokens: 100, reservedTokens: 200, estimateTokens: 1 }).ok, false);
});
test('结算按实际扣退差额：幂等、余额永不为负', () => {
  const s = C.settleCompute({ userId: 'u1', requestId: 'r1',
    balanceTokens: 1000, reservedTokens: 300, actualTokens: 250 });
  assert.equal(s.chargedTokens, 250); assert.equal(s.refundedTokens, 50);
  assert.equal(s.balanceTokens, 750);
  const again = C.settleCompute({ userId: 'u1', requestId: 'r1',
    balanceTokens: 750, reservedTokens: 300, actualTokens: 250,
    alreadySettled: true });
  assert.equal(again.decision, 'unchanged'); assert.equal(again.chargedTokens, 0);
  const over = C.settleCompute({ userId: 'u1', requestId: 'r2',
    balanceTokens: 100, reservedTokens: 100, actualTokens: 150 });
  assert.equal(over.decision, 'insufficient_balance');
  assert.equal(over.balanceTokens, 100);
});
test('充值去商店不去市场；价未定不冒充可买', () => {
  const r = C.checkTopup({ userId: 'u1', tokens: 10000, where: 'shop' });
  assert.equal(r.ok, true); assert.equal(r.purchasable, false);
  assert.equal(r.price, null); assert.equal(r.rate, null);
  assert.equal(C.checkTopup({ userId: 'u1', tokens: 10000,
    where: 'market' }).ok, false);
  assert.equal(C.checkTopup({ userId: 'u1', tokens: 0 }).ok, false);
});
test('政策闸：单轨/共开关/静默切换/透支/写死价全拒', () => {
  for (const p of [{ singleTrackOnly: true }, { sharedSwitch: true },
    { silentFallbackToPlatform: true }, { platformOverdraft: true },
    { topupAtMarket: true }, { price: 9 }, { rate: 100 },
    { noKeyNoService: true }, { keyToBus: true }]) {
    assert.equal(C.validateComputePolicy(p).ok, false, JSON.stringify(p));
  }
  assert.equal(C.validateComputePolicy({}).ok, true);
});
test('凭证字段整单拒绝不回显；坏余额/坏偏好 fail-closed', () => {
  const r = C.chooseComputeTrack({ ...BASE, apiKey: 'whatever' });
  assert.equal(r.ok, false);
  assert.equal(JSON.stringify(r).includes('whatever'), false);
  assert.equal(C.deriveComputeAvailability({ ...BASE,
    platformBalanceTokens: -1 }).ok, false);
  assert.equal(C.chooseComputeTrack({ ...BASE,
    preference: 'whatever' }).ok, false);
  assert.equal(C.reserveCompute({ userId: 'u1', requestId: 'r1',
    balanceTokens: 100, reservedTokens: 0, estimateTokens: 10,
    platformSwitchOff: true }).ok, false);
});
