'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { checkMembershipTimezone } =
  require('../scripts/membership_timezone_check.js');
const base = { tier: 'free', venue: 'settings' };
const JAN = Date.UTC(2026, 0, 15, 12, 0, 0);
const JUL = Date.UTC(2026, 6, 15, 12, 0, 0);

test('未选回退UTC不按IP猜', () => {
  const r = checkMembershipTimezone(base);
  assert.equal(r.ok, true);
  assert.equal(r.zone, 'UTC');
  assert.equal(r.isDefaultUtc, true);
  assert.equal(r.supportedIsDraft, true);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.timezoneDelivered, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('自选上海偏移派生+480账单UTC不漂', () => {
  const r = checkMembershipTimezone({ ...base,
    tier: 'entry', venue: 'personal_center',
    chosenZone: 'Asia/Shanghai', presentUtcMs: JAN });
  assert.equal(r.ok, true);
  assert.equal(r.presentation.offsetMinutes, 480);
  assert.equal(r.presentation.billingMomentUtcMs, JAN);
  assert.equal(r.billingStoredInUtc, true);
});
test('夏令时偏移派生冬夏不同', () => {
  const w = checkMembershipTimezone({ ...base,
    chosenZone: 'America/New_York', presentUtcMs: JAN });
  const s = checkMembershipTimezone({ ...base,
    chosenZone: 'America/New_York', presentUtcMs: JUL });
  assert.equal(w.presentation.offsetMinutes, -300);
  assert.equal(s.presentation.offsetMinutes, -240);
});
test('自报偏移对不上停派生赢', () => {
  const r = checkMembershipTimezone({ ...base,
    chosenZone: 'Asia/Shanghai', presentUtcMs: JAN,
    declaredOffsetMinutes: 0 });
  assert.equal(r.ok, false);
  assert.equal(r.derivedOffsetMinutes, 480);
});
test('未支持时区诚实停报支持数', () => {
  const r = checkMembershipTimezone({ ...base,
    chosenZone: 'Pacific/Auckland' });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'zone_not_supported_yet');
  assert.ok(r.supportedCount > 0);
});
test('宿主清单须含UTC且不重复', () => {
  const r = checkMembershipTimezone({ ...base,
    supportedZones: ['Asia/Shanghai'] });
  assert.equal(r.ok, false);
  const d = checkMembershipTimezone({ ...base,
    supportedZones: ['UTC', 'UTC'] });
  assert.equal(d.ok, false);
});
test('策略付费墙/IP强制/账单漂移全拒', () => {
  for (const policy of [{ paywallForTimezone: true },
    { forceByIpCountry: true },
    { displayZoneShiftsBilling: true },
    { selfReportedOffsetAccepted: true },
    { inventGapLocalTime: true },
    { sellTimezoneData: true }]) {
    const r = checkMembershipTimezone(
      { ...base, policy });
    assert.equal(r.ok, false);
  }
});
test('夏令时空档本地时刻诚实停', () => {
  const r = checkMembershipTimezone({ ...base,
    chosenZone: 'America/New_York',
    localTimeInDstGap: true });
  assert.equal(r.ok, false);
  assert.equal(r.reason,
    'local_time_does_not_exist_dst_gap');
});
test('入口市场拒管理员同路', () => {
  const r = checkMembershipTimezone(
    { tier: 'free', venue: 'market' });
  assert.equal(r.ok, false);
  const a = checkMembershipTimezone(
    { tier: 'admin', venue: 'settings',
      chosenZone: 'Europe/London', presentUtcMs: JUL });
  assert.equal(a.ok, true);
  assert.equal(a.presentation.offsetMinutes, 60);
});
test('凭证字段拒不回显未知档拒', () => {
  const r = checkMembershipTimezone(
    { ...base, token: 'x' });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'token');
  assert.ok(!JSON.stringify(r).includes('"x"'));
  const u = checkMembershipTimezone(
    { tier: 'vip', venue: 'settings' });
  assert.equal(u.ok, false);
});
test('时区名格式非法拒', () => {
  const r = checkMembershipTimezone({ ...base,
    chosenZone: 'Shanghai' });
  assert.equal(r.ok, false);
});
test('宿主清单非草案标记', () => {
  const r = checkMembershipTimezone({ ...base,
    supportedZones: ['UTC', 'Asia/Shanghai'],
    chosenZone: 'Asia/Shanghai' });
  assert.equal(r.ok, true);
  assert.equal(r.supportedIsDraft, false);
  assert.equal(r.supportedCount, 2);
});
