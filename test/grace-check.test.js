'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/grace_check.js');

const base = { tier: 'medium', expiresAt: '2027-01-24', graceDays: 7 };

test('策略校验：0 合法明标 noGrace，负/小数/超上限判错', () => {
  assert.deepEqual(m.validateGracePolicy({ graceDays: 7 }),
    { ok: true, graceDays: 7, noGrace: false, readonly: true, deleteData: false });
  assert.equal(m.validateGracePolicy({ graceDays: 0 }).noGrace, true);
  for (const g of [-1, 1.5, 91, '7', null, undefined]) {
    assert.equal(m.validateGracePolicy({ graceDays: g }).ok, false, String(g));
  }
});

test('active：未到期可写，daysLeft 对版', () => {
  const s = m.graceState({ ...base, today: '2027-01-20' });
  assert.equal(s.phase, 'active');
  assert.equal(s.daysLeft, 4);
  assert.equal(s.permissions.write, true);
  assert.equal(s.graceEnd, '2027-01-31');
});

test('宽限只读：可读可导出不可写，数据只读保留不删', () => {
  const s = m.graceState({ ...base, today: '2027-01-28' });
  assert.equal(s.phase, 'grace_readonly');
  assert.equal(s.graceDaysLeft, 3);
  assert.deepEqual(s.permissions, { read: true, write: false, exportData: true, renewVenue: 'shop' });
  assert.equal(s.dataAction, 'readonly_keep');
  assert.equal(s.fallbackTier, 'free');
});

test('宽限边界：最后一日仍只读，次日回落免费', () => {
  assert.equal(m.graceState({ ...base, today: '2027-01-31' }).phase, 'grace_readonly');
  const s = m.graceState({ ...base, today: '2027-02-01' });
  assert.equal(s.phase, 'expired_fallback');
  assert.equal(s.dataAction, 'readonly_keep'); // 回落也不自动删
  assert.equal(s.permissions.write, false);
});

test('graceDays=0：到期次日直接回落，无宽限期', () => {
  const s = m.graceState({ tier: 'entry', expiresAt: '2027-01-24', today: '2027-01-25', graceDays: 0 });
  assert.equal(s.phase, 'expired_fallback');
});

test('管理员超集/免费档无宽限概念', () => {
  assert.equal(m.graceState({ ...base, today: '2028-01-01', isAdmin: true }).phase, 'admin');
  assert.equal(m.graceState({ tier: 'free', today: '2028-01-01', graceDays: 7 }).phase, 'free');
});

test('坏日期/未知档 fail-closed', () => {
  assert.equal(m.graceState({ ...base, expiresAt: '2027-02-30', today: '2027-01-01' }).ok, false);
  assert.equal(m.graceState({ ...base, today: 'x' }).reason, 'bad_today');
  assert.throws(() => m.graceState({ tier: 'vip', today: '2027-01-01' }), RangeError);
});

test('提醒点：到期前/到期日/宽限首末日升序，0 宽限无宽限提醒', () => {
  const r = m.reminderSchedule({ expiresAt: '2027-01-24', graceDays: 7 });
  assert.deepEqual(r.points.map((p) => p.kind),
    ['before_expiry', 'before_expiry', 'expiry_day', 'grace_start', 'grace_last_day']);
  assert.equal(r.points[0].date, '2027-01-17');
  assert.equal(r.points.at(-1).date, '2027-01-31');
  const r0 = m.reminderSchedule({ expiresAt: '2027-01-24', graceDays: 0 });
  assert.equal(r0.points.some((p) => p.kind.startsWith('grace')), false);
});

test('动作校验：宽限内读/导出/续费放行，写拒，删/延宽限恒拒', () => {
  const g = { ...base, today: '2027-01-28' };
  assert.equal(m.validateGraceAction({ ...g, action: 'read' }).ok, true);
  assert.equal(m.validateGraceAction({ ...g, action: 'export' }).ok, true);
  assert.deepEqual(m.validateGraceAction({ ...g, action: 'renew' }),
    { ok: true, phase: 'grace_readonly', venue: 'shop' });
  assert.equal(m.validateGraceAction({ ...g, action: 'write' }).reason, 'grace_readonly');
  assert.equal(m.validateGraceAction({ ...g, action: 'delete_data' }).reason, 'never_auto_delete');
  assert.equal(m.validateGraceAction({ ...g, action: 'extend_grace' }).reason, 'grace_not_extendable');
  assert.equal(m.validateGraceAction({ ...g, action: 'hack' }).reason, 'unknown_action');
});

test('公共面无内部方法名、无市场续费', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'grace_check.js'), 'utf8');
  assert.equal(/八维|market.*renew|renew.*market/i.test(src), false);
});
