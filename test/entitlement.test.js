'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/entitlement.js');

const NOW = '2026-12-24T12:00:00Z';

test('registry 29 行：basic6/advanced23，minTier 分布 free6/entry8/medium15，草案18', () => {
  assert.equal(m.FEATURES.length, 29);
  assert.equal(m.FEATURES.filter((f) => f.level === 'basic').length, 6);
  assert.equal(m.FEATURES.filter((f) => f.level === 'advanced').length, 23);
  const dist = {};
  for (const f of m.FEATURES) dist[f.minTier] = (dist[f.minTier] || 0) + 1;
  assert.deepEqual(dist, { free: 6, entry: 8, medium: 15 });
  assert.equal(m.FEATURES.filter((f) => f.minTierStatus === 'draft').length, 18);
  assert.equal(new Set(m.FEATURES.map((f) => f.id)).size, 29);
});

test('basic 全员免费，普通档无 grant 也可用', () => {
  for (const f of m.FEATURES.filter((x) => x.level === 'basic')) {
    const v = m.canUse(f.id, { tierId: 'free', now: NOW });
    assert.equal(v.canUse, true, f.id);
    assert.equal(v.reason, 'basic_free');
    assert.equal(v.action, null);
  }
});

test('档位本身不授予 advanced：高级档无 grant 仍锁，下一步去商店', () => {
  const v = m.canUse('data_interface', { tierId: 'advanced', grants: [], now: NOW });
  assert.equal(v.canUse, false);
  assert.equal(v.reason, 'needs_entitlement');
  assert.equal(v.eligible, true);
  assert.equal(v.action, 'shop');
});

test('逐项 grant 放行 advanced，三种 grant 形态皆可', () => {
  assert.equal(m.canUse('iot_connect', { tierId: 'entry', grants: ['iot_connect'], now: NOW }).reason,
    'advanced_entitlement');
  assert.equal(m.canUse('iot_connect', {
    tierId: 'entry', grants: [{ feature: 'iot_connect', expiresAt: '2027-01-01' }], now: NOW,
  }).canUse, true);
  assert.equal(m.canUse('iot_connect', {
    tierId: 'entry', grants: { iot_connect: true }, now: NOW,
  }).canUse, true);
});

test('grant 过期/撤销/坏日期 fail-closed，报因区分', () => {
  const expired = m.canUse('iot_connect', {
    tierId: 'entry', grants: [{ feature: 'iot_connect', expiresAt: '2026-12-23' }], now: NOW,
  });
  assert.equal(expired.canUse, false);
  assert.equal(expired.reason, 'entitlement_expired');
  // 到期日当天仍有效
  assert.equal(m.canUse('iot_connect', {
    tierId: 'entry', grants: [{ feature: 'iot_connect', expiresAt: '2026-12-24' }], now: NOW,
  }).canUse, true);
  assert.equal(m.canUse('iot_connect', {
    tierId: 'entry', grants: [{ feature: 'iot_connect', revoked: true }], now: NOW,
  }).reason, 'entitlement_revoked');
  assert.equal(m.canUse('iot_connect', {
    tierId: 'entry', grants: [{ feature: 'iot_connect', expiresAt: '2026-02-30' }], now: NOW,
  }).canUse, false);
  // 同功能一条过期一条有效：有效胜出
  assert.equal(m.canUse('iot_connect', {
    tierId: 'entry',
    grants: [
      { feature: 'iot_connect', expiresAt: '2026-01-01' },
      { feature: 'iot_connect', expiresAt: '2027-01-01' },
    ],
    now: NOW,
  }).canUse, true);
});

test('低于 minTier 无 grant：tier_below_min_tier，资格面 eligible=false', () => {
  const v = m.canUse('data_interface', { tierId: 'entry', grants: [], now: NOW });
  assert.equal(v.canUse, false);
  assert.equal(v.reason, 'tier_below_min_tier');
  assert.equal(v.minTier, 'medium');
  assert.equal(v.eligible, false);
  assert.equal(v.action, 'shop');
});

test('matrix_social OFF_RESERVED：管理员+grant 也不放行，无购买动作', () => {
  assert.deepEqual([...m.RESERVED_OFF_FEATURES], ['matrix_social']);
  const v = m.canUse('matrix_social', {
    tierId: 'advanced', isAdmin: true, grants: ['matrix_social'], now: NOW,
  });
  assert.equal(v.canUse, false);
  assert.equal(v.reason, 'off_reserved');
  assert.equal(v.action, null);
  // 宿主显式开开关后才走正常判定（本件不负责开开关）
  assert.equal(m.canUse('matrix_social', {
    tierId: 'medium', grants: ['matrix_social'], now: NOW, switchState: 'on',
  }).canUse, true);
});

test('管理员超集：advanced 无 grant 直通（matrix 除外）', () => {
  const v = m.canUse('finance_center', { tierId: 'free', isAdmin: true, now: NOW });
  assert.equal(v.canUse, true);
  assert.equal(v.reason, 'admin_superset');
  const s = m.summarizeEntitlements({ tierId: 'free', isAdmin: true, now: NOW });
  assert.equal(s.usable, 28);
  assert.equal(s.reservedOff, 1);
});

test('未知功能不放行，未知档位抛错不静默降级', () => {
  const v = m.canUse('nope', { tierId: 'free', now: NOW });
  assert.equal(v.canUse, false);
  assert.equal(v.reason, 'unknown_feature');
  assert.throws(() => m.canUse('chart_basic', { tierId: 'vip', now: NOW }), RangeError);
  assert.throws(() => m.eligibleFeatures('vip'), RangeError);
});

test('资格面 eligibleFeatures 按档递增，草案行明标不冒充定版', () => {
  assert.equal(m.eligibleFeatures('free').length, 6);
  assert.equal(m.eligibleFeatures('entry').length, 14);
  assert.equal(m.eligibleFeatures('medium').length, 29);
  assert.equal(m.eligibleFeatures('advanced').length, 29);
  const draft = m.canUse('theme_skins', { tierId: 'entry', grants: ['theme_skins'], now: NOW });
  assert.equal(draft.canUse, true);
  assert.equal(draft.minTierStatus, 'draft');
});

test('发放前校验：basic/管理员无须发，低档与 OFF_RESERVED 拒绝', () => {
  assert.equal(m.validateGrantIntent('chart_basic', { tierId: 'free' }).reason,
    'basic_free_no_grant_needed');
  assert.equal(m.validateGrantIntent('iot_connect', { tierId: 'free' }).reason,
    'tier_below_min_tier');
  assert.equal(m.validateGrantIntent('matrix_social', { tierId: 'advanced' }).reason,
    'off_reserved_no_new_grant');
  assert.equal(m.validateGrantIntent('iot_connect', { tierId: 'entry', isAdmin: true }).reason,
    'admin_superset_no_grant_needed');
  const ok = m.validateGrantIntent('iot_connect', { tierId: 'entry' });
  assert.equal(ok.ok, true);
  assert.equal(ok.intent.price, null);
});

test('批查保序去重，activeGrants 只列有效授权，汇总计数对平', () => {
  const rows = m.canUseMany(['iot_connect', 'chart_basic', 'iot_connect', 'nope'],
    { tierId: 'entry', grants: ['iot_connect'], now: NOW });
  assert.deepEqual(rows.map((r) => r.feature), ['iot_connect', 'chart_basic', 'nope']);
  assert.deepEqual(m.activeGrants(
    ['iot_connect', { feature: 'theme_skins', expiresAt: '2026-01-01' }, 'ghost'],
    { now: NOW },
  ), ['iot_connect']);
  const s = m.summarizeEntitlements({ tierId: 'free', grants: [], now: NOW });
  assert.equal(s.total, 29);
  assert.equal(s.usable, 6);
  assert.equal(s.locked, 22);
  assert.equal(s.reservedOff, 1);
  assert.equal(s.draftMinTier, 18);
});

test('price=null 不写死金额，公共面无内部方法名，不改输入', () => {
  assert.equal(m.PRICE, null);
  const grants = [{ feature: 'iot_connect', expiresAt: '2027-01-01' }];
  const snapshot = JSON.stringify(grants);
  m.canUse('iot_connect', { tierId: 'entry', grants, now: NOW });
  assert.equal(JSON.stringify(grants), snapshot);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'entitlement.js'), 'utf8');
  assert.ok(!src.includes('八维'), 'public code must not expose internal method name');
});
