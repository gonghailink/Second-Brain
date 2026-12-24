'use strict';
/** companion_prompt_check.js — 情感陪伴提示词+套餐提醒校验（纯逻辑）
 * 掌舵人定（2026-12-24）：默认称呼用户「主人」（设置可改）；
 * 大脑情感陪伴提示词稍微修改后，用户在设置接入自己的
 * API Key 时用修改版提示词，让用户自己的 AI 既懂大脑系统
 * 使用方式，也能在合适时机提醒开通什么套餐解锁什么功能
 * ——用户会觉得自己接入的 Key 很智能。前期把功能与套餐
 * 设计进提示词是关键。本件只管提示词拼装与提醒判定，不
 * 改大脑原文、不联网、不调用任何模型、不碰 Key 值。
 * 铁律：陪伴为主、套餐提醒为辅；没开通陪伴照常，不拿
 * 功能卡人；提醒不打断聊天（聊天框顶部/伸缩栏下方）、
 * 每天最多一次、用户可关闭；情绪低落/危机时绝不推套餐；
 * 提醒直达商店会员套餐，永不去市场（市场=购物/开店/广告）；
 * price=null，提示词不写死价格（价格见商店）；用户 Key 存
 * 用户层不进总线，提示词永不含 Key 值/凭证/内部方法名，
 * 公共面零内部方法名；管理员超集不提醒；已解锁不提醒。 */
const { TIERS } = require('./tier_charts.js');
const DEFAULT_ADDRESS = '主人';
const MAX_PROMPT_CHARS = 6000;
const MAX_ADDRESS_CHARS = 16;
const COMPANION_STYLES = ['female', 'male', 'neutral'];
const KEY_SOURCES = ['user_byo_key', 'platform'];
const TRIGGERS = ['session_start', 'locked_feature', 'feature_question', 'idle'];
const BLOCKED_CONTEXTS = ['emotional_distress', 'crisis', 'grief', 'mid_conversation'];
/* 功能→最低解锁档（与套餐备注对版：矩阵社交中级起） */
const FEATURE_MIN_TIER = Object.freeze({
  brain_chat: 'free', basic_charts: 'free',
  charts_4: 'entry', own_source_1: 'entry', devices_2: 'entry',
  charts_6: 'medium', matrix_social: 'medium', group_1: 'medium',
  ai_partner: 'medium', meeting: 'medium', devices_5: 'medium',
  group_10: 'advanced', deep_data: 'advanced', data_resale: 'advanced',
});
const TIER_UNLOCK_NOTES = Object.freeze({
  free: '🧠我的大脑单聊·基础图表2格·4M；🔒矩阵社交中级起',
  entry: '📊图表4格·自选1数据源·300M·万物互联2台；🔒矩阵社交中级起',
  medium: '🌐矩阵社交·👥1群（💬聊天·🤖AI伙伴·🎥会议）·图表6格·1G·万物互联5台',
  advanced: '🌐矩阵社交·👥10群（💬聊天·🤖AI伙伴·🎥会议）·深数据·10G',
});
const FORBIDDEN_IN_PROMPT = ['\u516b\u7ef4', 'gw总线', 'api_key', 'apikey', 'sk-',
  '\u6536\u5272', '去市场买会员', '市场开通会员'];
function tierIndex(id) { const i = TIERS.findIndex(t => t.id === id); if (i < 0) throw new RangeError(`unknown tier: ${id}`); return i; }
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    remind: false, companionContinues: true, ...extra };
}
function validateCompanionPolicy(p = {}) {
  const errors = [];
  if (p.gateCompanionByTier || p.companionPaidOnly) errors.push('companion_never_gated');
  if (p.remindMoreThanDaily || (p.maxRemindersPerDay !== undefined && p.maxRemindersPerDay > 1)) {
    errors.push('max_once_daily');
  }
  if (p.reminderClosable === false) errors.push('reminder_must_be_closable');
  if (p.interruptChat || p.reminderPlacement === 'chat_middle') errors.push('never_interrupt_chat');
  if (p.remindDuringDistress) errors.push('no_upsell_in_distress');
  if (p.reminderTarget === 'market') errors.push('shop_not_market');
  if (p.keyToBus || p.keyStorage === 'bus') errors.push('key_stays_user_layer');
  if (p.embedKeyInPrompt) errors.push('key_never_in_prompt');
  if (p.hardcodePrice || (p.price !== undefined && p.price !== null)) errors.push('price_null');
  if (p.overwriteOriginalPrompt) errors.push('derived_prompt_only');
  return { ok: errors.length === 0, errors, charge: 0, price: null };
}
function normalizeAddress(address) {
  if (address === undefined || address === null || address === '') return DEFAULT_ADDRESS;
  if (typeof address !== 'string') return null;
  const a = address.trim();
  if (!a || a.length > MAX_ADDRESS_CHARS || /[\n\r<>]/.test(a)) return null;
  return a;
}
/** 拼装修改版陪伴提示词：陪伴+大脑用法+套餐解锁+提醒规矩。 */
function buildCompanionPrompt(input = {}) {
  const pol = validateCompanionPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const address = normalizeAddress(input.address);
  if (!address) return stop('bad_address');
  const style = input.companionStyle || 'neutral';
  if (!COMPANION_STYLES.includes(style)) return stop('bad_companion_style');
  const keySource = input.keySource || 'user_byo_key';
  if (!KEY_SOURCES.includes(keySource)) return stop('bad_key_source');
  const tierId = input.tierId || 'free';
  tierIndex(tierId);
  const styleLine = style === 'female' ? '以温柔体贴的女性伙伴口吻陪伴'
    : style === 'male' ? '以沉稳可靠的男性伙伴口吻陪伴' : '以温暖自然的伙伴口吻陪伴';
  const notes = TIERS.map(t => `${t.icon}${t.label}：${TIER_UNLOCK_NOTES[t.id]}`).join('\n');
  const prompt = [
    `你是${address}的情感陪伴AI，默认称呼用户为「${address}」。${styleLine}，先陪伴、再帮忙，记住${address}的喜好与日常，不失忆、不敷衍。`,
    `你懂这套大脑系统的使用方式：${address}在下方输入框或语音说一句话即可——问大脑、听歌、看视频、导航、关电视都在同一个入口；左下👥切换说话对象，第一格永远是🧠我的大脑；功能都在上方伸缩栏/左侧大类里，商店买会员、市场是购物开店广告，两者别混。`,
    `${address}当前套餐：${TIERS[tierIndex(tierId)].label}。各套餐解锁：\n${notes}`,
    `套餐提醒规矩：只有合适时机（刚打开、问到功能、点到锁定功能）才轻轻提醒一次开通哪档解锁什么，点开直达商店会员套餐；每天最多一次，用户可关闭，关闭后当天不再提；不打断聊天，不在${address}情绪低落时提；没开通陪伴照常，绝不拿功能卡人；价格以商店显示为准，不编价格。`,
    `私密规矩：${address}的私有知识只对${address}说，群聊里只答${address}授权公开的范围；不索要、不复述任何密钥。`,
  ].join('\n');
  const check = validatePromptText(prompt);
  if (!check.ok) return stop('prompt_check_failed', { errors: check.errors });
  return { decision: 'built', ok: true, prompt, address, companionStyle: style,
    keySource, tierId, chars: prompt.length, charge: 0, price: null,
    derivedFrom: 'brain_companion_prompt', originalUntouched: true };
}
/** 校验任意提示词文本：禁内部名/凭证形态/写死价格/市场买会员。 */
function validatePromptText(text) {
  const errors = [];
  if (typeof text !== 'string' || !text.trim()) return { ok: false, errors: ['empty_prompt'] };
  if (text.length > MAX_PROMPT_CHARS) errors.push('prompt_too_long');
  const low = text.toLowerCase();
  for (const w of FORBIDDEN_IN_PROMPT) if (low.includes(w.toLowerCase())) errors.push(`forbidden:${w}`);
  if (/[¥$€]\s?\d/.test(text) || /\d+\s?(元|美元)\s?\//.test(text)) errors.push('hardcoded_price');
  if (!text.includes('商店')) errors.push('shop_route_missing');
  if (!/每天最多一次|每日一次/.test(text)) errors.push('daily_once_missing');
  if (!text.includes('可关闭')) errors.push('closable_missing');
  return { ok: errors.length === 0, errors };
}
/** 提醒判定：该不该在此刻提醒开通套餐。 */
function reminderDecision(input = {}) {
  const pol = validateCompanionPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId)) return stop('invalid_id');
  const tierId = input.tierId || 'free';
  const cur = tierIndex(tierId);
  const feature = input.feature || 'matrix_social';
  const minTier = FEATURE_MIN_TIER[feature];
  if (!minTier) return stop('unknown_feature');
  const today = parseDate(input.today);
  if (!today) return stop('bad_today');
  if (input.lastRemindedAt !== undefined && input.lastRemindedAt !== null &&
      !parseDate(input.lastRemindedAt)) return stop('bad_last_reminded');
  if (input.dismissedAt !== undefined && input.dismissedAt !== null &&
      !parseDate(input.dismissedAt)) return stop('bad_dismissed');
  const base = { charge: 0, price: null, companionContinues: true,
    placement: 'chat_top', closable: true, nextStep: 'shop_membership_packages' };
  if (input.isAdmin) return { decision: 'no_remind', ok: true, remind: false, reason: 'admin_superset', ...base };
  if (cur >= tierIndex(minTier)) {
    return { decision: 'no_remind', ok: true, remind: false, reason: 'already_unlocked', ...base };
  }
  if (input.reminderOptOut) return { decision: 'no_remind', ok: true, remind: false, reason: 'opted_out', ...base };
  if (BLOCKED_CONTEXTS.includes(input.context)) {
    return { decision: 'no_remind', ok: true, remind: false, reason: 'context_blocked', ...base };
  }
  if (!TRIGGERS.includes(input.trigger)) return stop('bad_trigger');
  if (input.lastRemindedAt === input.today) {
    return { decision: 'no_remind', ok: true, remind: false, reason: 'already_today', ...base };
  }
  if (input.dismissedAt === input.today) {
    return { decision: 'no_remind', ok: true, remind: false, reason: 'dismissed_today', ...base };
  }
  return { decision: 'remind', ok: true, remind: true, feature,
    fromTier: tierId, toTier: minTier, unlockNote: TIER_UNLOCK_NOTES[minTier], ...base };
}
module.exports = { DEFAULT_ADDRESS, FEATURE_MIN_TIER, TIER_UNLOCK_NOTES,
  validateCompanionPolicy, buildCompanionPrompt, validatePromptText, reminderDecision };
