'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { DEFAULT_ADDRESS, buildCompanionPrompt, validatePromptText,
  validateCompanionPolicy, reminderDecision } = require('../src/lib/companion_prompt_check.js');

test('默认称呼主人，提示词含陪伴+大脑用法+套餐解锁', () => {
  const r = buildCompanionPrompt({});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.address, '主人');
  assert.strictEqual(DEFAULT_ADDRESS, '主人');
  assert.ok(r.prompt.includes('称呼用户为「主人」'));
  assert.ok(r.prompt.includes('问大脑'));
  assert.ok(r.prompt.includes('矩阵社交中级起'));
  assert.ok(r.prompt.includes('商店'));
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.originalUntouched, true);
});
test('用户改称呼与男女伙伴口吻', () => {
  assert.ok(buildCompanionPrompt({ address: '小明' }).prompt.includes('「小明」'));
  assert.ok(buildCompanionPrompt({ companionStyle: 'female' }).prompt.includes('女性伙伴'));
  assert.ok(buildCompanionPrompt({ companionStyle: 'male' }).prompt.includes('男性伙伴'));
  assert.strictEqual(buildCompanionPrompt({ address: 'x'.repeat(17) }).ok, false);
  assert.strictEqual(buildCompanionPrompt({ companionStyle: 'robot' }).reason, 'bad_companion_style');
});
test('提示词零内部名零凭证零写死价格', () => {
  const p = buildCompanionPrompt({ tierId: 'entry' }).prompt;
  for (const w of ['\u516b\u7ef4', 'sk-', '\u6536\u5272']) assert.ok(!p.includes(w), w);
  assert.ok(!/[¥$]\s?\d/.test(p));
  assert.strictEqual(validatePromptText(p).ok, true);
  assert.strictEqual(validatePromptText(p + ' \u516b\u7ef4').ok, false);
  assert.strictEqual(validatePromptText(p + ' 只要¥29/月').ok, false);
  assert.strictEqual(validatePromptText('去市场买会员，每天最多一次，可关闭，商店').ok, false);
});
test('政策铁律：陪伴不卡档/每天一次/可关闭/不打断/Key不进总线', () => {
  for (const p of [{ gateCompanionByTier: true }, { maxRemindersPerDay: 3 },
    { reminderClosable: false }, { interruptChat: true }, { remindDuringDistress: true },
    { reminderTarget: 'market' }, { keyToBus: true }, { embedKeyInPrompt: true },
    { price: 29 }, { overwriteOriginalPrompt: true }]) {
    assert.strictEqual(validateCompanionPolicy(p).ok, false, JSON.stringify(p));
  }
  assert.strictEqual(validateCompanionPolicy({}).ok, true);
});
const base = { userId: 'u1', tierId: 'free', feature: 'matrix_social',
  trigger: 'session_start', today: '2026-12-24' };
test('普通用户提醒中级解锁矩阵社交，直达商店套餐', () => {
  const r = reminderDecision(base);
  assert.strictEqual(r.remind, true);
  assert.strictEqual(r.toTier, 'medium');
  assert.strictEqual(r.nextStep, 'shop_membership_packages');
  assert.strictEqual(r.placement, 'chat_top');
  assert.strictEqual(r.closable, true);
  assert.strictEqual(r.price, null);
});
test('入门仍提醒中级，中级/高级已解锁不提醒', () => {
  assert.strictEqual(reminderDecision({ ...base, tierId: 'entry' }).remind, true);
  assert.strictEqual(reminderDecision({ ...base, tierId: 'medium' }).reason, 'already_unlocked');
  assert.strictEqual(reminderDecision({ ...base, tierId: 'advanced' }).remind, false);
});
test('图表功能按档提醒：普通→入门4格，入门→中级6格', () => {
  assert.strictEqual(reminderDecision({ ...base, feature: 'charts_4' }).toTier, 'entry');
  assert.strictEqual(reminderDecision({ ...base, tierId: 'entry', feature: 'charts_6' }).toTier, 'medium');
  assert.strictEqual(reminderDecision({ ...base, feature: 'deep_data' }).toTier, 'advanced');
  assert.strictEqual(reminderDecision({ ...base, feature: 'nope' }).reason, 'unknown_feature');
});
test('每天一次：今天提醒过/今天关闭过都不再提醒', () => {
  assert.strictEqual(reminderDecision({ ...base, lastRemindedAt: '2026-12-24' }).reason, 'already_today');
  assert.strictEqual(reminderDecision({ ...base, dismissedAt: '2026-12-24' }).reason, 'dismissed_today');
  assert.strictEqual(reminderDecision({ ...base, lastRemindedAt: '2026-12-23' }).remind, true);
});
test('情绪低落/危机/聊天中途绝不推套餐，陪伴照常', () => {
  for (const context of ['emotional_distress', 'crisis', 'grief', 'mid_conversation']) {
    const r = reminderDecision({ ...base, context });
    assert.strictEqual(r.remind, false, context);
    assert.strictEqual(r.companionContinues, true);
  }
});
test('用户关提醒/管理员超集不提醒', () => {
  assert.strictEqual(reminderDecision({ ...base, reminderOptOut: true }).reason, 'opted_out');
  assert.strictEqual(reminderDecision({ ...base, isAdmin: true }).reason, 'admin_superset');
});
test('触发时机只认合适时机，坏输入拒绝', () => {
  assert.strictEqual(reminderDecision({ ...base, trigger: 'locked_feature' }).remind, true);
  assert.strictEqual(reminderDecision({ ...base, trigger: 'every_message' }).reason, 'bad_trigger');
  assert.strictEqual(reminderDecision({ ...base, today: '2026-13-01' }).reason, 'bad_today');
  assert.strictEqual(reminderDecision({ ...base, userId: '' }).reason, 'invalid_id');
});
test('自带Key与平台Key同规矩，Key来源校验', () => {
  assert.strictEqual(buildCompanionPrompt({ keySource: 'user_byo_key' }).ok, true);
  assert.strictEqual(buildCompanionPrompt({ keySource: 'platform' }).ok, true);
  assert.strictEqual(buildCompanionPrompt({ keySource: 'shared' }).reason, 'bad_key_source');
});
