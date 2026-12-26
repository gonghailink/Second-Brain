'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const N = require('../src/lib/notice_check.js');

const autoBase = {
  accountId: 'u1', tier: 'entry', today: '2026-12-24',
  kind: 'auto_renew_charge', eventAt: '2026-12-31',
  contentFields: ['charge_date', 'amount_or_price_pending', 'how_to_cancel'],
  noticeHistory: [],
};
const expiryBase = {
  accountId: 'u1', tier: 'medium', today: '2026-12-24',
  kind: 'expiry_reminder', eventAt: '2026-12-31',
  contentFields: ['expires_at', 'data_after_expiry', 'how_to_renew'],
  noticeHistory: [],
};

test('策略：收费/essential退订/营销冒充/悄悄涨价扣款/删记录/无站内恒拒，上限有界', () => {
  assert.deepEqual(N.validateNoticePolicy(),
    { ok: true, maxPerEvent: 3, noticeFee: false,
      essentialOptOut: false, inAppRequired: true });
  assert.equal(N.validateNoticePolicy({ noticeFee: true }).reason,
    'notice_must_be_free');
  assert.equal(N.validateNoticePolicy({ essentialOptOut: true }).reason,
    'essential_cannot_opt_out');
  assert.equal(N.validateNoticePolicy({ marketingAsEssential: true }).reason,
    'marketing_not_essential');
  assert.equal(N.validateNoticePolicy({ silentPriceChange: true }).reason,
    'notice_required');
  assert.equal(N.validateNoticePolicy({ silentCharge: true }).reason,
    'notice_required');
  assert.equal(N.validateNoticePolicy({ deleteNoticeRecord: true }).reason,
    'never_auto_delete');
  assert.equal(N.validateNoticePolicy({ inAppRequired: false }).reason,
    'in_app_notice_required');
  assert.equal(N.validateNoticePolicy({ maxPerEvent: 0 }).ok, false);
  assert.equal(N.validateNoticePolicy({ maxPerEvent: 6 }).ok, false);
});

test('日程：扣款7/1天、涨价30/7天、到期7/3/1天、冻结当天', () => {
  assert.deepEqual(N.noticeSchedule('auto_renew_charge', '2026-12-31').items,
    [{ offsetDays: 7, dueDate: '2026-12-24' },
     { offsetDays: 1, dueDate: '2026-12-30' }]);
  assert.deepEqual(N.noticeSchedule('price_change', '2027-01-31').items,
    [{ offsetDays: 30, dueDate: '2027-01-01' },
     { offsetDays: 7, dueDate: '2027-01-24' }]);
  assert.deepEqual(
    N.noticeSchedule('expiry_reminder', '2026-12-31').items.map(
      (i) => i.offsetDays), [7, 3, 1]);
  assert.deepEqual(N.noticeSchedule('freeze_notice', '2026-12-24').items,
    [{ offsetDays: 0, dueDate: '2026-12-24' }]);
  assert.equal(N.noticeSchedule('marketing', '2026-12-24').ok, false);
});

test('到期发：扣款提前7天档 send_now，下一步去商店不去市场', () => {
  const d = N.noticeDecision(autoBase);
  assert.equal(d.decision, 'send_now');
  assert.equal(d.offsetDays, 7);
  assert.equal(d.leadDays, 7);
  assert.equal(d.venue, 'shop');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.deepEqual(d.channels, ['in_app']);
  assert.equal(d.idempotencyKey,
    'notice:u1:auto_renew_charge:2026-12-31:7');
});

test('多档到期只发最紧迫一档，不补发连环轰炸', () => {
  const d = N.noticeDecision({ ...autoBase, eventAt: '2026-12-25' });
  assert.equal(d.decision, 'send_now');
  assert.equal(d.offsetDays, 1);
  assert.equal(d.leadDays, 1);
});

test('迟发：扣款当天才通知明标迟发，推进须等够1天转 auto 闸', () => {
  const d = N.noticeDecision({ ...autoBase, eventAt: '2026-12-24' });
  assert.equal(d.decision, 'send_now_late');
  assert.equal(d.proceedingBlockedUntil, '2026-12-25');
  assert.equal(d.proceedingReferral, 'auto_check');
});

test('迟发：涨价只提前17天判迟发，推进须等够30天转 price 闸', () => {
  const d = N.noticeDecision({
    accountId: 'u1', tier: 'entry', today: '2026-12-24',
    kind: 'price_change', eventAt: '2027-01-10',
    contentFields: ['old_price', 'new_price', 'effective_date',
      'how_to_cancel'],
    noticeHistory: [],
  });
  assert.equal(d.decision, 'send_now_late');
  assert.equal(d.offsetDays, 30);
  assert.equal(d.proceedingBlockedUntil, '2027-01-23');
  assert.equal(d.proceedingReferral, 'price_check');
});

test('退订边界：提醒类可退订，essential 退订被忽略照发并明标', () => {
  const out = N.noticeDecision(
    { ...expiryBase, optedOutKinds: ['expiry_reminder'] });
  assert.equal(out.decision, 'opted_out');
  const essential = N.noticeDecision(
    { ...autoBase, optedOutKinds: ['auto_renew_charge'] });
  assert.equal(essential.decision, 'send_now');
  assert.equal(essential.optOutIgnoredEssential, true);
  assert.equal(N.noticeDecision(
    { ...expiryBase, optedOutKinds: ['marketing'] }).reason,
  'bad_opted_out_kinds');
});

test('幂等：本档已发判 already_sent 带下一档；未到期判 not_due_yet', () => {
  const sent = N.noticeDecision({ ...expiryBase, noticeHistory: [
    { noticeId: 'n1', kind: 'expiry_reminder', eventAt: '2026-12-31',
      offsetDays: 7, sentAt: '2026-12-24' }] });
  assert.equal(sent.decision, 'already_sent');
  assert.equal(sent.duplicate, true);
  assert.equal(sent.nextDueDate, '2026-12-28');
  const early = N.noticeDecision({ ...expiryBase, eventAt: '2027-01-10' });
  assert.equal(early.decision, 'not_due_yet');
  assert.equal(early.nextDueDate, '2027-01-03');
  assert.equal(early.daysUntilDue, 10);
});

test('防轰炸上限：已发达上限不再发，判 already_sent capped', () => {
  const d = N.noticeDecision({
    ...expiryBase, eventAt: '2026-12-27', policy: { maxPerEvent: 1 },
    noticeHistory: [
      { noticeId: 'n1', kind: 'expiry_reminder', eventAt: '2026-12-27',
        offsetDays: 7, sentAt: '2026-12-20' }],
  });
  assert.equal(d.decision, 'already_sent');
  assert.equal(d.capped, true);
});

test('内容与渠道：缺必备字段不许发，只发站外不算通知到位', () => {
  const missing = N.noticeDecision(
    { ...autoBase, contentFields: ['charge_date'] });
  assert.equal(missing.reason, 'content_incomplete');
  assert.deepEqual(missing.missingFields,
    ['amount_or_price_pending', 'how_to_cancel']);
  assert.equal(N.noticeDecision({ ...autoBase, contentFields: undefined })
    .reason, 'content_fields_unknown');
  assert.equal(N.noticeDecision({ ...autoBase, channels: ['email'] }).reason,
    'in_app_notice_required');
  assert.equal(N.noticeDecision(
    { ...autoBase, channels: ['in_app', 'carrier_pigeon'] }).reason,
  'bad_channels');
  const ok = N.noticeDecision(
    { ...autoBase, channels: ['in_app', 'email', 'push'] });
  assert.equal(ok.decision, 'send_now');
});

test('历史必传数组：未知/坏条目/同档重复整单拒绝', () => {
  const noHist = { ...autoBase };
  delete noHist.noticeHistory;
  assert.equal(N.noticeDecision(noHist).reason, 'notice_history_unknown');
  assert.equal(N.noticeDecision({ ...autoBase, noticeHistory: [
    { noticeId: 'n1', kind: 'auto_renew_charge', eventAt: '2026-12-31',
      offsetDays: 7, sentAt: '2026-12-25' }] }).reason,
  'bad_notice_history');
  assert.equal(N.noticeDecision({ ...autoBase, noticeHistory: [
    { noticeId: 'n1', kind: 'auto_renew_charge', eventAt: '2026-12-31',
      offsetDays: 7, sentAt: '2026-12-24' },
    { noticeId: 'n2', kind: 'auto_renew_charge', eventAt: '2026-12-31',
      offsetDays: 7, sentAt: '2026-12-24' }] }).reason,
  'bad_notice_history');
});

test('适用面：管理员超集无账单通知，免费档无付费通知但冻结通知照发', () => {
  assert.equal(N.noticeDecision({ ...autoBase, isAdmin: true }).decision,
    'not_applicable');
  assert.equal(N.noticeDecision({ ...expiryBase, tier: 'free' }).decision,
    'not_applicable');
  const freeze = N.noticeDecision({
    accountId: 'u1', tier: 'free', today: '2026-12-24',
    kind: 'freeze_notice', eventAt: '2026-12-24',
    contentFields: ['freeze_reason', 'review_deadline', 'appeal_channel'],
    noticeHistory: [],
  });
  assert.equal(freeze.decision, 'send_now');
  assert.equal(freeze.venue, null);
});

test('状态派生：scheduled/due/overdue/sent/complete/opted_out', () => {
  assert.equal(N.noticeState({ ...expiryBase, eventAt: '2027-01-10' }).phase,
    'scheduled');
  assert.equal(N.noticeState(expiryBase).phase, 'due');
  assert.equal(N.noticeState({ ...autoBase, eventAt: '2026-12-24' }).phase,
    'overdue');
  assert.equal(N.noticeState({ ...expiryBase, noticeHistory: [
    { noticeId: 'n1', kind: 'expiry_reminder', eventAt: '2026-12-31',
      offsetDays: 7, sentAt: '2026-12-24' }] }).phase, 'sent');
  assert.equal(N.noticeState({
    ...expiryBase, today: '2026-12-30', noticeHistory: [
      { noticeId: 'n1', kind: 'expiry_reminder', eventAt: '2026-12-31',
        offsetDays: 7, sentAt: '2026-12-24' },
      { noticeId: 'n2', kind: 'expiry_reminder', eventAt: '2026-12-31',
        offsetDays: 3, sentAt: '2026-12-28' },
      { noticeId: 'n3', kind: 'expiry_reminder', eventAt: '2026-12-31',
        offsetDays: 1, sentAt: '2026-12-30' }] }).phase, 'complete');
  assert.equal(N.noticeState(
    { ...expiryBase, optedOutKinds: ['expiry_reminder'] }).phase,
  'opted_out');
});

test('意图双闸：功能未开拒，已发/未到期不冒充新发送', () => {
  assert.equal(N.validateNoticeIntent(autoBase).reason, 'notice_not_open');
  const ok = N.validateNoticeIntent({ ...autoBase, noticeOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.venue, 'shop');
  assert.equal(ok.price, null);
  assert.equal(N.validateNoticeIntent(
    { ...expiryBase, eventAt: '2027-01-10', noticeOpen: true }).reason,
  'not_due_yet');
});

test('动作闸：发/查/退订提醒放行，收费退essential营销冒充悄悄删恒拒，推进转邻件', () => {
  assert.equal(N.validateNoticeAction({ action: 'send_notice' }).ok, true);
  assert.equal(N.validateNoticeAction(
    { action: 'opt_out_reminder', kind: 'expiry_reminder' }).ok, true);
  assert.equal(N.validateNoticeAction(
    { action: 'opt_out_reminder', kind: 'price_change' }).reason,
  'essential_cannot_opt_out');
  assert.equal(N.validateNoticeAction({ action: 'opt_out_essential' }).ok,
    false);
  assert.equal(N.validateNoticeAction(
    { action: 'marketing_as_essential' }).ok, false);
  assert.equal(N.validateNoticeAction({ action: 'silent_charge' }).ok, false);
  assert.equal(N.validateNoticeAction(
    { action: 'delete_notice_record' }).ok, false);
  assert.equal(N.validateNoticeAction(
    { action: 'external_only_notice' }).reason, 'in_app_notice_required');
  assert.equal(N.validateNoticeAction({ action: 'direct_charge' }).reason,
    'refer_auto_check');
  assert.equal(N.validateNoticeAction(
    { action: 'direct_price_change' }).reason, 'refer_price_check');
  assert.equal(N.validateNoticeAction({ action: 'whatever' }).ok, false);
});

test('未知档抛 RangeError；公共面无内部方法名', () => {
  assert.throws(() => N.noticeDecision({ ...autoBase, tier: 'gold' }),
    RangeError);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'notice_check.js'),
    'utf8');
  assert.equal(/八维|判决器|判官/.test(src), false);
});
