'use strict';
/** membership_renewal_reminder_check.js — 会员续费提醒校验
 * （纯逻辑，图纸行:会员系统）
 * 与 renewal_timing（何时扣）/notice（通用通知）/dunning
 * （扣款失败催收）分工：本件专管「自动续费扣款前 / 到期前
 * 提前提醒排期」，防扣款前不提醒、提醒藏取消入口、拿续费
 * 提醒塞营销、金额变了不说清就扣。
 * 铁律：
 *  - 自动续费扣款提醒是 essential：营销退订挡不住它，
 *    策略层压制 essential / 只在扣款后提醒全拒；
 *  - 提醒必须带管理/取消入口（个人中心，永不去市场），
 *    藏取消、假倒计时等暗黑模式全拒；
 *  - 排期全派生：提醒时刻 = 续费时刻 − 提前天数，声明
 *    排期对不上即停；提前天数草案默认 [7,3,1]、宿主可
 *    配置每项 0–30 天、最多草案 4 次（未定版）；
 *  - 金额/币种须与宿主续费金额一致，金额变了须先发价格
 *    变更通知才许提醒扣款；
 *  - 免费档/管理员超集/试用赠送期不发付费续费提醒；
 *    同周期同提前档已发过不重复发；
 *  - 本件只判定排期不真发送不真扣款：reminderSent=false、
 *    charge=0、price=null、sellable=0，矩阵社交
 *    OFF_RESERVED；凭证字段递归拒绝只报字段名。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const PAID_TIERS = TIER_IDS.filter((id) => id !== 'free');
const CHANNELS = Object.freeze(['email', 'in_app', 'push']);
const DEFAULT_LEAD_DAYS = Object.freeze([7, 3, 1]);
const DAY_MS = 86400000;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer'];

function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, reminderSent: false,
    destination: 'personal_center',
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function parseTime(v) {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:?\d{2})$/.test(v))
    return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}
function validateReminderPolicy(p = {}) {
  const errors = [];
  if (p.suppressEssentialReminders)
    errors.push('essential_renewal_reminder_never_suppressed');
  if (p.remindOnlyAfterCharge)
    errors.push('reminder_must_precede_charge');
  if (p.hideCancelEntry || p.fakeCountdown ||
      p.marketingContentInReminder)
    errors.push('no_dark_patterns_in_reminder');
  let leadDays = [...DEFAULT_LEAD_DAYS];
  if (p.leadDays !== undefined) {
    if (!Array.isArray(p.leadDays) || p.leadDays.length === 0 ||
        p.leadDays.length > 4 ||
        p.leadDays.some((d) => !Number.isInteger(d) ||
          d < 0 || d > 30) ||
        new Set(p.leadDays).size !== p.leadDays.length)
      errors.push('lead_days_out_of_bounds');
    else leadDays = [...p.leadDays].sort((a, b) => b - a);
  }
  return { ok: errors.length === 0, errors, leadDays,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipRenewalReminder(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected', { field: bad });
  const pol = validateReminderPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined &&
      input.venue !== 'personal_center')
    return stop('manage_entry_only_in_personal_center_never_market');
  if (!isId(input.userId) || !isId(input.cycleId))
    return stop('user_and_cycle_id_required');
  if (input.isAdmin)
    return stop('admin_superset_no_paid_renewal_reminder');
  if (!TIER_IDS.includes(input.tier))
    return stop('unknown_tier');
  if (!PAID_TIERS.includes(input.tier))
    return stop('free_tier_no_paid_renewal_reminder');
  if (input.termKind !== undefined && input.termKind !== 'paid')
    return stop('trial_or_gift_term_no_paid_renewal_reminder');
  const now = parseTime(input.now);
  const renewsAt = parseTime(input.renewsAt);
  if (now === null || renewsAt === null)
    return stop('times_must_carry_timezone');
  if (renewsAt <= now)
    return stop('renewal_already_due_use_dunning_or_expiry_flow');
  if (input.autoRenew === true &&
      input.marketingOptedOut && input.suppressBecauseOptOut)
    return stop('essential_reminder_not_blocked_by_marketing_optout');
  if (input.autoRenew !== true && input.expiryReminderOptedOut)
    return { ok: true, decision: 'skip_opted_out_expiry_reminder',
      charge: 0, price: null, sellable: 0, reminderSent: false,
      destination: 'personal_center',
      matrixSocial: 'OFF_RESERVED', schedule: [] };
  const channels = input.channels;
  if (!Array.isArray(channels) || channels.length === 0 ||
      channels.some((c) => !CHANNELS.includes(c)) ||
      new Set(channels).size !== channels.length)
    return stop('at_least_one_known_channel_required');
  if (input.manageEntryIncluded !== true)
    return stop('reminder_must_include_manage_and_cancel_entry');
  if (input.autoRenew === true) {
    if (!Number.isInteger(input.renewalAmountCents) ||
        input.renewalAmountCents <= 0 ||
        !Number.isInteger(input.hostAmountCents) ||
        input.hostAmountCents <= 0)
      return stop('renewal_amount_must_be_positive_cents');
    if (input.renewalAmountCents !== input.hostAmountCents)
      return stop('reminder_amount_must_match_host_amount', {
        hostAmountCents: input.hostAmountCents });
    if (typeof input.currency !== 'string' ||
        !/^[A-Z]{3}$/.test(input.currency) ||
        input.currency !== input.hostCurrency)
      return stop('reminder_currency_must_match_host_currency');
    if (input.amountChanged &&
        input.priceChangeNoticeSent !== true)
      return stop('amount_changed_needs_price_change_notice_first');
  }
  const sent = input.sentLeadDays === undefined
    ? [] : input.sentLeadDays;
  if (!Array.isArray(sent) ||
      sent.some((d) => !pol.leadDays.includes(d)) ||
      new Set(sent).size !== sent.length)
    return stop('sent_lead_days_must_be_known_and_unique');
  const schedule = pol.leadDays.map((leadDays) => ({
    leadDays,
    remindAt: new Date(renewsAt - leadDays * DAY_MS).toISOString(),
    status: sent.includes(leadDays) ? 'already_sent'
      : (renewsAt - leadDays * DAY_MS <= now ? 'due_now'
        : 'scheduled'),
  }));
  if (input.declaredSchedule !== undefined) {
    const declared = input.declaredSchedule;
    const derived = schedule.map((s) => s.remindAt);
    if (!Array.isArray(declared) ||
        declared.length !== derived.length ||
        declared.some((v, i) => parseTime(v) !==
          Date.parse(derived[i])))
      return stop('declared_schedule_must_match_derived',
        { derivedSchedule: derived });
  }
  const due = schedule.filter((s) => s.status === 'due_now');
  const upcoming = schedule.filter(
    (s) => s.status === 'scheduled');
  return { ok: true,
    decision: due.length > 0 ? 'remind_now' : 'scheduled',
    userId: input.userId, cycleId: input.cycleId,
    tier: input.tier, autoRenew: input.autoRenew === true,
    essential: input.autoRenew === true,
    channels: [...channels], schedule,
    dueLeadDays: due.map((s) => s.leadDays),
    nextReminderAt: upcoming.length > 0
      ? upcoming[0].remindAt : null,
    renewalAmountCents: input.autoRenew === true
      ? input.renewalAmountCents : null,
    currency: input.autoRenew === true ? input.currency : null,
    charge: 0, price: null, sellable: 0, reminderSent: false,
    destination: 'personal_center',
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipRenewalReminder,
  validateReminderPolicy, DEFAULT_LEAD_DAYS };
