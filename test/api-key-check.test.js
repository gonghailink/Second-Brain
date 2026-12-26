'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../src/lib/api_key_check.js');
const REC = { state: 'verified', provider: 'openai',
  fingerprint: 'fp_abc12345', lastVerifiedAt: '2026-12-20' };
const TODAY = '2026-12-24';

test('未接入/已撤销：未接通，下一步去设置接入', () => {
  const a = K.deriveKeyStatus({ userId: 'u1', today: TODAY });
  assert.equal(a.state, 'not_connected'); assert.equal(a.usable, false);
  assert.equal(a.nextStep, 'connect_in_settings');
  const b = K.deriveKeyStatus({ userId: 'u1', today: TODAY,
    record: { state: 'revoked' } });
  assert.equal(b.state, 'revoked'); assert.equal(b.connected, false);
});
test('已验证且新鲜：可用；验证陈旧超30天须复验不冒充可用', () => {
  const ok = K.deriveKeyStatus({ userId: 'u1', today: TODAY, record: REC });
  assert.equal(ok.usable, true); assert.equal(ok.nextStep, 'ready');
  const stale = K.deriveKeyStatus({ userId: 'u1', today: TODAY,
    record: { ...REC, lastVerifiedAt: '2026-11-01' } });
  assert.equal(stale.usable, false); assert.equal(stale.verifyStale, true);
  assert.equal(stale.nextStep, 'verify_key');
});
test('过期 Key 派生 expired；填过未验证不算可用', () => {
  const exp = K.deriveKeyStatus({ userId: 'u1', today: TODAY,
    record: { ...REC, expiresAt: '2026-12-01' } });
  assert.equal(exp.state, 'expired'); assert.equal(exp.usable, false);
  const un = K.deriveKeyStatus({ userId: 'u1', today: TODAY,
    record: { state: 'connected_unverified', provider: 'qwen', fingerprint: 'fp_xyz98765' } });
  assert.equal(un.connected, true); assert.equal(un.usable, false);
});
test('平台开关关闭：明示未开放，不冒充已接通', () => {
  const r = K.deriveKeyStatus({ userId: 'u1', today: TODAY, record: REC,
    platformSwitchOff: true });
  assert.equal(r.usable, false); assert.equal(r.reason, 'platform_switch_off');
  assert.equal(K.connectKey({ userId: 'u1', provider: 'openai',
    fingerprint: 'fp_abc12345', platformSwitchOff: true }).ok, false);
});
test('凭证字段整单拒绝不回显：含嵌套', () => {
  const r = K.connectKey({ userId: 'u1', provider: 'openai',
    fingerprint: 'fp_abc12345', apiKey: 'whatever' });
  assert.equal(r.ok, false); assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(JSON.stringify(r).includes('whatever'), false);
  assert.equal(K.deriveKeyStatus({ userId: 'u1', today: TODAY,
    record: { ...REC, nested: { secret: 'x' } } }).ok, false);
});
test('接入只登记指纹：新接须验证，换 Key 旧指纹作废，同指纹幂等', () => {
  const c = K.connectKey({ userId: 'u1', provider: 'deepseek', fingerprint: 'fp_new12345' });
  assert.equal(c.decision, 'connected'); assert.equal(c.state, 'connected_unverified');
  assert.equal(c.usable, false); assert.equal(c.keyStorage, 'user_layer');
  const rep = K.connectKey({ userId: 'u1', provider: 'deepseek',
    fingerprint: 'fp_new99999', currentRecord: REC });
  assert.equal(rep.decision, 'replaced'); assert.equal(rep.previousFingerprintRevoked, true);
  const same = K.connectKey({ userId: 'u1', provider: 'openai',
    fingerprint: 'fp_abc12345', currentRecord: REC });
  assert.equal(same.decision, 'unchanged'); assert.equal(same.changed, false);
});
test('非法 provider/指纹拒绝：sk- 形态指纹不收', () => {
  assert.equal(K.connectKey({ userId: 'u1', provider: 'nope', fingerprint: 'fp_abc12345' }).ok, false);
  assert.equal(K.connectKey({ userId: 'u1', provider: 'openai', fingerprint: 'sk-abc12345' }).ok, false);
  assert.equal(K.connectKey({ userId: 'u1', provider: 'openai', fingerprint: 'x' }).ok, false);
});
test('验证结果分类：ok 可用，401 类 invalid，额度/厂商错分开，陪伴照常', () => {
  const ok = K.recordVerification({ userId: 'u1', record: REC, result: 'ok', today: TODAY });
  assert.equal(ok.state, 'verified'); assert.equal(ok.usable, true);
  assert.equal(ok.lastVerifiedAt, TODAY);
  const bad = K.recordVerification({ userId: 'u1', record: REC, result: 'unauthorized', today: TODAY });
  assert.equal(bad.state, 'invalid'); assert.equal(bad.companionContinues, true);
  assert.equal(bad.nextStep, 'replace_key_in_settings');
  assert.equal(K.recordVerification({ userId: 'u1', record: REC,
    result: 'quota_exceeded', today: TODAY }).state, 'quota_exhausted');
  assert.equal(K.recordVerification({ userId: 'u1', record: REC,
    result: 'provider_down', today: TODAY }).state, 'provider_error');
  assert.equal(K.recordVerification({ userId: 'u1', record: REC,
    result: 'raw_error_text', today: TODAY }).ok, false);
});
test('断开即删、停用保留不可用、未接入断开幂等', () => {
  const d = K.disconnectKey({ userId: 'u1', record: REC });
  assert.equal(d.decision, 'disconnected'); assert.equal(d.fingerprintDeleted, true);
  assert.equal('fingerprint' in d, false);
  const dis = K.disconnectKey({ userId: 'u1', record: REC, mode: 'disable' });
  assert.equal(dis.state, 'disabled_by_user'); assert.equal(dis.usable, false);
  assert.equal(K.disconnectKey({ userId: 'u1' }).decision, 'unchanged');
});
test('政策：用户层不进总线、不入提示词、不卡档、price null', () => {
  assert.equal(K.validateApiKeyPolicy({}).ok, true);
  assert.ok(K.validateApiKeyPolicy({ keyStorage: 'bus' }).errors.includes('key_stays_user_layer'));
  assert.ok(K.validateApiKeyPolicy({ keyToBus: true }).errors.includes('key_never_to_bus'));
  assert.ok(K.validateApiKeyPolicy({ embedKeyInPrompt: true }).errors.includes('key_never_in_prompt'));
  assert.ok(K.validateApiKeyPolicy({ gateByTier: true }).errors.includes('never_gated_by_tier'));
  assert.ok(K.validateApiKeyPolicy({ price: 1 }).errors.includes('price_null'));
});
test('状态不明 fail-closed：未知状态/坏日期拒绝不冒充可用', () => {
  assert.equal(K.deriveKeyStatus({ userId: 'u1', today: TODAY,
    record: { state: 'maybe', provider: 'openai', fingerprint: 'fp_abc12345' } }).ok, false);
  assert.equal(K.deriveKeyStatus({ userId: 'u1', today: '2026-13-40', record: REC }).ok, false);
  assert.equal(K.deriveKeyStatus({ today: TODAY, record: REC }).ok, false);
});
test('不收费 price 恒 null', () => {
  for (const r of [K.deriveKeyStatus({ userId: 'u1', today: TODAY, record: REC }),
    K.connectKey({ userId: 'u1', provider: 'openai', fingerprint: 'fp_abc12345' }),
    K.disconnectKey({ userId: 'u1', record: REC })]) {
    assert.equal(r.charge, 0); assert.equal(r.price, null);
  }
});
