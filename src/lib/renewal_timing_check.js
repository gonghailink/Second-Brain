'use strict';
/** renewal_timing_check.js — 续费时机 7/0 校验（提醒与打开一起）（纯逻辑）
 * 掌舵人定（2026-12-24）：用户购买后自动关闭（开通/购买
 * 入口藏起，不天天催），到期后自动打开；也可以让用户的
 * AI 提前提醒续费。问：什么时候自动打开合适？
 * 修正（掌舵人 2026-12-24 21:19）：提醒和打开是一起的，
 * 取消 3 天才开。口径 7/0——
 *  · >7 天：安静期，入口关、AI 不提续费；
 *  · ≤7 天：AI 提醒的同时续费入口自动打开，一起；
 *  · 0 天到期/已过期：入口开着，AI 当天提醒一次，
 *    之后每天至多一次、可关闭，宽限只读不删数据。
 * 总开关最高级：审核/合规关着时到期也不露入口、AI 不
 * 提购买。自动续费已开且支付正常则不提醒不打开，失败
 * 才进 7/0 段。管理员超集/免费档无续费。低落/危机/聊
 * 天中途永不卖。去商店永不去市场，price=null。
 * 分工：renew_check 管续费叠加/自动续费同意，本件只管
 * 「何时打开入口、何时让 AI 开口」的时机。本件不联网
 * 不落库不发提醒不扣款，sellable=0。 */
const EARLY_DAYS = 7;
const OPEN_DAYS = 7; // 与提醒同日，提醒即打开
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, entryVisible: false, aiRemind: false, ...extra };
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
/** 政策校验：7/0 钉死，提醒与打开同日，防催太早/开太晚/天天催。 */
function validateRenewalTimingPolicy(p = {}) {
  const errors = [];
  if (p.earlyRemindDays !== undefined && p.earlyRemindDays !== EARLY_DAYS) {
    errors.push('early_remind_at_7_days');
  }
  if (p.entryOpenDays !== undefined && p.entryOpenDays !== OPEN_DAYS) {
    errors.push('entry_opens_with_remind_at_7_days');
  }
  if (p.remindAndOpenSeparate) errors.push('remind_and_open_together');
  if (p.entryStaysOpenAfterPurchase) errors.push('close_after_purchase');
  if (p.entryNeverReopens) errors.push('reopen_before_expiry');
  if (p.remindMoreThanOnceDaily) errors.push('ai_remind_max_once_daily');
  if (p.remindNotClosable) errors.push('reminder_closable');
  if (p.sellWhenLowMood || p.sellInCrisis || p.interruptChat) {
    errors.push('never_sell_low_mood_crisis_mid_chat');
  }
  if (p.overrideMasterSwitch) errors.push('master_switch_overrides_all');
  if (p.remindWhenAutoRenewOk) errors.push('auto_renew_ok_stays_quiet');
  if (p.renewAtMarket) errors.push('renew_at_shop_never_market');
  if (p.deleteDataOnExpiry) errors.push('grace_readonly_no_delete');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
function stageOf(days) {
  if (days > EARLY_DAYS) return 'quiet';
  if (days > 0) return 'remind_open_7';
  if (days === 0) return 'expiry_0';
  return 'expired';
}
/** 派生当前段：入口开不开、AI 提不提。 */
function deriveRenewalTiming(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateRenewalTimingPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!Number.isInteger(input.daysUntilExpiry)) return stop('bad_days_until_expiry');
  const base = { decision: 'ok', ok: true, charge: 0, price: null,
    sellable: 0, destination: 'shop', purchasable: false };
  // 管理员超集/免费档无续费概念。
  if (input.isAdmin) {
    return { ...base, stage: 'none', entryVisible: false, aiRemind: false,
      reason: 'no_renewal_needed' };
  }
  if (input.tier === 'free') {
    return { ...base, stage: 'none', entryVisible: false, aiRemind: false,
      reason: 'free_tier_upgrade_not_renew' };
  }
  const stage = stageOf(input.daysUntilExpiry);
  // 总开关关：审核/合规期，入口不露、AI 不提购买（最高级）。
  if (input.masterSwitchOn !== true) {
    return { ...base, stage, entryVisible: false, aiRemind: false,
      reason: 'master_switch_off' };
  }
  // 自动续费开且支付正常：安静，入口关；失败才落回三段。
  const auto = input.autoRenew || {};
  if (auto.enabled && auto.paymentOk && input.daysUntilExpiry > 0) {
    return { ...base, stage: 'quiet', entryVisible: false, aiRemind: false,
      reason: 'auto_renew_will_handle' };
  }
  const entryVisible = stage === 'remind_open_7' || stage === 'expiry_0'
    || stage === 'expired';
  // AI 提醒：每段一次；过期后每天至多一次；关了今天不再提；
  // 用户关掉续费提醒则永不提（入口照常按段打开）。
  const rem = input.reminder || {};
  const ctx = input.context || {};
  let aiRemind = false;
  let remindReason = 'not_due';
  if (stage === 'quiet') remindReason = 'quiet_period';
  else if (rem.userOptOut) remindReason = 'user_opted_out';
  else if (ctx.lowMood || ctx.crisis || ctx.midChat) remindReason = 'never_sell_now';
  else if (rem.closedToday) remindReason = 'closed_today_no_repeat';
  else if (stage !== 'expired' && rem.lastStageReminded === stage) {
    remindReason = 'stage_already_reminded';
  } else if (stage === 'expired' && rem.remindedToday) {
    remindReason = 'already_reminded_today';
  } else { aiRemind = true; remindReason = 'due_' + stage; }
  return { ...base, stage, entryVisible, aiRemind,
    remindStage: aiRemind ? stage : null, reason: remindReason,
    closable: true, maxPerDay: 1 };
}
module.exports = { EARLY_DAYS, OPEN_DAYS, validateRenewalTimingPolicy,
  deriveRenewalTiming };
