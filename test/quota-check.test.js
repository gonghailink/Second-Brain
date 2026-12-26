'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/quota_check.js');

const MIB = m.MIB;

test('四档默认配额对定版：存储4M/300M/1G/10G，设备0/2/5/10，群0/0/1/10', () => {
  assert.equal(m.quotaFor('free').limits.storageBytes, 4 * MIB);
  assert.equal(m.quotaFor('entry').limits.storageBytes, 300 * MIB);
  assert.equal(m.quotaFor('medium').limits.storageBytes, 1024 * MIB);
  assert.equal(m.quotaFor('advanced').limits.storageBytes, 10240 * MIB);
  assert.deepEqual(['free', 'entry', 'medium', 'advanced'].map((t) => m.quotaFor(t).limits.devices),
    [0, 2, 5, 10]);
  assert.deepEqual(['free', 'entry', 'medium', 'advanced'].map((t) => m.quotaFor(t).limits.groups),
    [0, 0, 1, 10]);
  assert.equal(m.quotaFor('entry').limits.selectedSources, 1);
  assert.equal(m.quotaFor('medium').ownSources, true);
  assert.equal(m.quotaFor('free').ownSources, false);
  assert.equal(m.quotaFor('advanced').dataByCategory, true);
  assert.equal(m.PRICE, null);
});

test('图表格数随档：普通基础2/入门4/中级6/高级6+深数据', () => {
  assert.equal(m.quotaFor('free').chartCount, 2);
  assert.equal(m.quotaFor('entry').chartCount, 4);
  assert.equal(m.quotaFor('medium').chartCount, 6);
  assert.equal(m.quotaFor('advanced').chartCount, 6);
  assert.equal(m.quotaFor('advanced').deepData, true);
  assert.equal(m.quotaFor('medium').deepData, false);
});

test('用量+增量在配额内放行，剩余与占比对平', () => {
  const v = m.checkQuota('entry', {
    usage: { storageBytes: 100 * MIB, devices: 1 },
    increment: { storageBytes: 50 * MIB, devices: 1 },
  });
  assert.equal(v.allowed, true);
  assert.equal(v.reason, 'within_quota');
  assert.equal(v.action, null);
  assert.equal(v.dimensions.storageBytes.projected, 150 * MIB);
  assert.equal(v.dimensions.storageBytes.remaining, 150 * MIB);
  assert.equal(v.dimensions.storageBytes.ratio, 0.5);
  assert.equal(v.dimensions.devices.state, 'full');
});

test('超额拒绝并指商店升级，永不指市场', () => {
  const v = m.checkQuota('free', { usage: { storageBytes: 4 * MIB }, increment: { storageBytes: 1 } });
  assert.equal(v.allowed, false);
  assert.equal(v.reason, 'quota_exceeded');
  assert.equal(v.action, 'shop');
  assert.equal(v.nextTier, 'entry');
  assert.equal(v.dimensions.storageBytes.over, 1);
  assert.equal(v.dimensions.storageBytes.state, 'over');
});

test('零配额维度：普通档加设备/群直接超额', () => {
  assert.equal(m.canAdd('free', 'devices', 0).ok, false);
  assert.equal(m.canAdd('entry', 'groups', 0).ok, false);
  assert.equal(m.canAdd('medium', 'groups', 0).ok, true);
  assert.equal(m.canAdd('medium', 'groups', 1).ok, false);
  assert.equal(m.canAdd('advanced', 'groups', 9).ok, true);
});

test('最高档超额只报超额，无购买动作', () => {
  const v = m.canAdd('advanced', 'devices', 10);
  assert.equal(v.ok, false);
  assert.equal(v.action, null);
  assert.equal(v.nextTier, null);
});

test('管理员超集不限配额，用量照报', () => {
  const v = m.checkQuota('free', {
    isAdmin: true,
    usage: { storageBytes: 999 * MIB, devices: 99, groups: 99 },
    increment: { devices: 1 },
  });
  assert.equal(v.allowed, true);
  assert.equal(v.reason, 'admin_superset');
  assert.equal(v.dimensions.devices.limit, null);
  assert.equal(v.dimensions.devices.projected, 100);
  assert.equal(v.dimensions.devices.state, 'unlimited');
  assert.equal(v.chartCount, 6);
  assert.equal(v.deepData, true);
});

test('接近上限标 near，阈值可调', () => {
  const usage = { storageBytes: 240 * MIB }; // 入门 300M 的 80%
  assert.equal(m.checkQuota('entry', { usage }).dimensions.storageBytes.state, 'near');
  assert.equal(m.checkQuota('entry', { usage, warnRatio: 0.9 }).dimensions.storageBytes.state, 'ok');
  assert.throws(() => m.checkQuota('entry', { usage, warnRatio: 0 }), RangeError);
  assert.throws(() => m.checkQuota('entry', { usage, warnRatio: 1.5 }), RangeError);
});

test('宿主配置覆盖生效，坏配置 fail-closed', () => {
  const config = { entry: { devices: 3 }, medium: { devices: 6 } };
  assert.equal(m.validateQuotaConfig(config).ok, true);
  assert.equal(m.quotaFor('entry', { config }).limits.devices, 3);
  assert.equal(m.quotaFor('advanced', { config }).limits.devices, 10); // 未覆盖走默认
  // 配反（高档低于低档）拒绝
  const bad = m.validateQuotaConfig({ entry: { devices: 9 } });
  assert.equal(bad.ok, false);
  assert.equal(bad.errors[0].reason, 'not_monotonic');
  assert.throws(() => m.quotaFor('entry', { config: { entry: { devices: 9 } } }), RangeError);
  // 未知档位/维度/负数/零存储/布尔面错型全拒
  assert.equal(m.validateQuotaConfig({ vip: { devices: 1 } }).ok, false);
  assert.equal(m.validateQuotaConfig({ entry: { seats: 1 } }).ok, false);
  assert.equal(m.validateQuotaConfig({ entry: { devices: -1 } }).ok, false);
  assert.equal(m.validateQuotaConfig({ entry: { devices: 1.5 } }).ok, false);
  assert.equal(m.validateQuotaConfig({ entry: { storageBytes: 0 } }).ok, false);
  assert.equal(m.validateQuotaConfig({ entry: { ownSources: 'yes' } }).ok, false);
  assert.equal(m.validateQuotaConfig(null).ok, true);
});

test('坏用量/未知维度/未知档位不静默放行', () => {
  assert.throws(() => m.checkQuota('entry', { usage: { devices: -1 } }), RangeError);
  assert.throws(() => m.checkQuota('entry', { usage: { devices: 1.5 } }), RangeError);
  assert.throws(() => m.checkQuota('entry', { usage: { seats: 1 } }), RangeError);
  assert.throws(() => m.checkQuota('vip', {}), RangeError);
  assert.equal(m.canAdd('entry', 'seats', 0).ok, false);
  assert.equal(m.canAdd('entry', 'seats', 0).reason, 'unknown_dimension');
});

test('降档超额只报不删：中级降普通逐维度点名', () => {
  const v = m.overQuotaAfterDowngrade('medium', 'free', {
    storageBytes: 500 * MIB, devices: 3, groups: 1, selectedSources: 1,
  });
  assert.equal(v.overQuota, true);
  assert.deepEqual([...v.exceeded], ['storageBytes', 'devices', 'groups', 'selectedSources']);
  assert.equal(v.action, 'shop');
  const ok = m.overQuotaAfterDowngrade('entry', 'free', { storageBytes: 2 * MIB });
  assert.equal(ok.overQuota, false);
  assert.equal(ok.action, null);
});

test('不改输入，公共面无内部方法名', () => {
  const usage = { devices: 1 };
  const config = { entry: { devices: 3 }, medium: { devices: 6 } };
  m.checkQuota('entry', { usage, increment: { devices: 1 }, config });
  assert.deepEqual(usage, { devices: 1 });
  assert.deepEqual(config, { entry: { devices: 3 }, medium: { devices: 6 } });
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'quota_check.js'), 'utf8');
  assert.equal(src.includes('八维'), false);
});
