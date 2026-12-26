'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../src/lib/address_check.js');

test('默认称呼主人：未设/空/清空都恢复主人', () => {
  assert.equal(A.DEFAULT_ADDRESS, '主人');
  assert.equal(A.resolveAddress({}).address, '主人');
  assert.equal(A.resolveAddress({ address: '' }).address, '主人');
  assert.equal(A.resolveAddress({ address: '   ' }).source, 'default');
  assert.equal(A.greetingFor({}).greeting, '主人，我在。');
});
test('预设兄弟朋友与自定义', () => {
  assert.equal(A.resolveAddress({ address: '兄弟' }).source, 'preset');
  assert.equal(A.resolveAddress({ address: '朋友' }).address, '朋友');
  const c = A.resolveAddress({ address: ' 小明 ' });
  assert.equal(c.address, '小明'); assert.equal(c.source, 'custom');
});
test('非法称呼拒绝：过长/控制符/凭证形态/非字符串', () => {
  assert.equal(A.normalizeAddress('一二三四五六七八九十甲乙丙丁戊己庚'), null);
  assert.equal(A.normalizeAddress('主人\n你好'), null);
  assert.equal(A.normalizeAddress('<主人>'), null);
  assert.equal(A.normalizeAddress('sk-abc'), null);
  assert.equal(A.normalizeAddress(123), null);
  assert.equal(A.resolveAddress({ address: 'sk-abc' }).ok, false);
});
test('政策：默认须主人、可改、不卡档、双端同步、price null', () => {
  assert.equal(A.validateAddressPolicy({}).ok, true);
  assert.ok(A.validateAddressPolicy({ defaultAddress: '朋友' }).errors.includes('default_must_be_master'));
  assert.ok(A.validateAddressPolicy({ gateByTier: true }).errors.includes('never_gated_by_tier'));
  assert.ok(A.validateAddressPolicy({ syncAcrossDevices: false }).errors.includes('must_sync_devices'));
  assert.ok(A.validateAddressPolicy({ price: 1 }).errors.includes('price_null'));
});
test('变更：改称呼同步各面，清空恢复默认', () => {
  const r = A.changeAddress({ userId: 'u1', currentAddress: '主人', nextAddress: '兄弟' });
  assert.equal(r.decision, 'changed'); assert.equal(r.address, '兄弟');
  assert.deepEqual(r.syncSurfaces, [...A.SURFACES]);
  const back = A.changeAddress({ userId: 'u1', currentAddress: '兄弟', nextAddress: '' });
  assert.equal(back.address, '主人'); assert.equal(back.resetToDefault, true);
});
test('变更幂等与非法用户', () => {
  const r = A.changeAddress({ userId: 'u1', currentAddress: '主人', nextAddress: '主人' });
  assert.equal(r.decision, 'unchanged'); assert.equal(r.changed, false);
  assert.equal(A.changeAddress({ currentAddress: '主人', nextAddress: '兄弟' }).ok, false);
});
test('各面一致性：问候回复提示词提醒同称呼', () => {
  const ok = A.checkSurfaceConsistency({ address: '主人',
    surfaces: { greeting: '主人', brain_reply: '主人', reminder: '主人' } });
  assert.equal(ok.ok, true);
  const bad = A.checkSurfaceConsistency({ address: '主人',
    surfaces: { greeting: '主人', brain_reply: '兄弟' } });
  assert.equal(bad.ok, false); assert.deepEqual(bad.mismatched, ['brain_reply']);
});
test('不收费 price 恒 null', () => {
  for (const r of [A.resolveAddress({}), A.changeAddress({ userId: 'u1', nextAddress: '朋友' })]) {
    assert.equal(r.charge, 0); assert.equal(r.price, null);
  }
});
