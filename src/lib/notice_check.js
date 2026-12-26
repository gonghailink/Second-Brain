'use strict';
/**
 * notice_check.js — 会员通知闸（该通知什么、何时到期、内容齐不齐纯逻辑）
 *
 * 定版口径：商店=买会员，市场=虚拟世界购物/开店/广告；通知恒免费、
 * price=null，账单类通知的下一步恒去商店管理会员，永不指向市场。
 * 与邻件分工：auto_check 管扣款前通知够不够提前（本件排出的
 * auto_renew_charge 通知是它的输入，不代替它放行扣款）、
 * freeze_check/outcome_check 管各自的 noticeSent 布尔（本件管那封
 * 通知本身到没到期、内容齐不齐）、grace_check/pause_check 管各自
 * 提醒日期表、renew_check/trial_check 管续费/试用本身——本件专管
 * 会员通知这一件事：种类、提前量、必备内容、渠道、去重、退订边界。
 * 铁律：扣款/涨价/冻结/裁定/扣款失败是 essential 通知，用户退订
 * 也必须发（不许悄悄扣款、悄悄涨价、悄悄冻结）；到期/试用结束
 * 提醒可退订；营销不许冒充 essential 绕过退订；同一事件同一档
 * 提前量只发一次（历史必传数组，未知拒绝，不许靠漏传重复轰炸）；
 * essential 通知迟发不等于可以照常推进——扣款/涨价通知没满足
 * 最小提前量时明标 proceedingBlockedUntil，推进须等够天数；
 * 通知记录留痕永不自动删除；站内通知恒在渠道内（只发邮件、
 * 用户没看邮箱不算通知到位）。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不真发通知、不删数据。只给判定，发送落库、
 * 渠道投递永远不在本件；通知功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const CHANNELS = Object.freeze(['in_app', 'email', 'push', 'sms']);
const DEFAULT_MAX_PER_EVENT = 3;
const HARD_MAX_PER_EVENT = 5;

/**
 * 通知种类表：offsetsDays = 事件日前几天发（0=事件当天）；
 * minLeadDays = 最小提前量，迟于此才发判迟发；essential 不可退订；
 * paidOnly = 仅付费档适用；venue = 下一步去处（账单类恒 shop）；
 * requiredFields = 通知内容必备字段，缺一不许发（内容不全的通知
 * 等于没通知）。auto_renew_charge 的 1 天与 auto_check 同口径。
 */
const KINDS = Object.freeze({
  auto_renew_charge: Object.freeze({
    essential: true, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([7, 1]), minLeadDays: 1,
    requiredFields: Object.freeze(
      ['charge_date', 'amount_or_price_pending', 'how_to_cancel']),
  }),
  price_change: Object.freeze({
    essential: true, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([30, 7]), minLeadDays: 30,
    requiredFields: Object.freeze(
      ['old_price', 'new_price', 'effective_date', 'how_to_cancel']),
  }),
  trial_ending: Object.freeze({
    essential: false, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([3, 1]), minLeadDays: 1,
    requiredFields: Object.freeze(
      ['trial_end_date', 'what_happens_next', 'how_to_cancel']),
  }),
  expiry_reminder: Object.freeze({
    essential: false, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([7, 3, 1]), minLeadDays: 1,
    requiredFields: Object.freeze(
      ['expires_at', 'data_after_expiry', 'how_to_renew']),
  }),
  grace_started: Object.freeze({
    essential: true, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([0]), minLeadDays: 0,
    requiredFields: Object.freeze(
      ['grace_end_date', 'readonly_scope', 'how_to_renew']),
  }),
  cancel_scheduled: Object.freeze({
    essential: true, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([0]), minLeadDays: 0,
    requiredFields: Object.freeze(
      ['effective_date', 'data_after_cancel', 'how_to_undo']),
  }),
  payment_failed: Object.freeze({
    essential: true, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([0]), minLeadDays: 0,
    requiredFields: Object.freeze(
      ['failed_at', 'retry_plan', 'how_to_update_payment']),
  }),
  refund_result: Object.freeze({
    essential: true, paidOnly: true, venue: 'shop',
    offsetsDays: Object.freeze([0]), minLeadDays: 0,
    requiredFields: Object.freeze(
      ['refund_outcome', 'amount_or_reason', 'appeal_channel']),
  }),
  freeze_notice: Object.freeze({
    essential: true, paidOnly: false, venue: null,
    offsetsDays: Object.freeze([0]), minLeadDays: 0,
    requiredFields: Object.freeze(
      ['freeze_reason', 'review_deadline', 'appeal_channel']),
  }),
  outcome_notice: Object.freeze({
    essential: true, paidOnly: false, venue: null,
    offsetsDays: Object.freeze([0]), minLeadDays: 0,
    requiredFields: Object.freeze(
      ['outcome', 'reason_or_restoration', 'appeal_channel']),
  }),
});
const KIND_IDS = Object.freeze(Object.keys(KINDS));

function tierIndex(id) {
  const i = TIERS.findIndex((t) => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}
function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
function iso(d) { return d.toISOString().slice(0, 10); }
function addDays(d, n) { return new Date(d.getTime() + n * DAY); }
function diffDays(a, b) { return Math.round((a - b) / DAY); }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    dataAfter: 'readonly_keep', ...extra };
}

/**
 * 通知策略校验：通知收费、essential 可退订、营销冒充 essential、
 * 悄悄涨价/扣款（免通知）、删通知记录、只发站外渠道恒拒；
 * 同一事件通知上限默认 3（硬顶 5）防轰炸。传反判错不静默修正。
 */
function validateNoticePolicy(policy) {
  const p = policy || {};
  if (p.noticeFee === true) return { ok: false, reason: 'notice_must_be_free' };
  if (p.essentialOptOut === true) {
    return { ok: false, reason: 'essential_cannot_opt_out' };
  }
  if (p.marketingAsEssential === true) {
    return { ok: false, reason: 'marketing_not_essential' };
  }
  if (p.silentPriceChange === true || p.silentCharge === true) {
    return { ok: false, reason: 'notice_required' };
  }
  if (p.deleteNoticeRecord === true) {
    return { ok: false, reason: 'never_auto_delete' };
  }
  if (p.inAppRequired === false) {
    return { ok: false, reason: 'in_app_notice_required' };
  }
  const max = p.maxPerEvent === undefined
    ? DEFAULT_MAX_PER_EVENT : p.maxPerEvent;
  if (!Number.isInteger(max) || max < 1 || max > HARD_MAX_PER_EVENT) {
    return { ok: false, reason: 'bad_max_per_event' };
  }
  return { ok: true, maxPerEvent: max, noticeFee: false,
    essentialOptOut: false, inAppRequired: true };
}

/** 某类通知对某事件日的发送日程：[{ offsetDays, dueDate }] 升序。 */
function noticeSchedule(kind, eventAt) {
  const meta = KINDS[kind];
  if (!meta) return { ok: false, reason: 'bad_kind' };
  const ev = parseDate(eventAt);
  if (!ev) return { ok: false, reason: 'bad_event_at' };
  const items = meta.offsetsDays
    .map((offsetDays) => ({ offsetDays, dueDate: iso(addDays(ev, -offsetDays)) }))
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  return { ok: true, kind, eventAt: iso(ev), essential: meta.essential,
    minLeadDays: meta.minLeadDays, items };
}

/**
 * 通知历史归一：必须传数组，未知拒绝——不许靠漏传历史让同一
 * 事件同一档提前量重复发送。每条 { noticeId, kind, eventAt,
 * offsetDays, sentAt }；坏条目整单判错。返回本事件已发记录。
 */
function normalizeNoticeHistory(history, today, kind, eventAtIso) {
  if (!Array.isArray(history)) {
    return { ok: false, reason: 'notice_history_unknown' };
  }
  const seenIds = new Set();
  const seenSlots = new Set();
  const sent = [];
  for (const h of history) {
    if (!h || typeof h.noticeId !== 'string' || h.noticeId.trim() === '' ||
        !KIND_IDS.includes(h.kind) ||
        !Number.isInteger(h.offsetDays) || h.offsetDays < 0) {
      return { ok: false, reason: 'bad_notice_history' };
    }
    const ev = parseDate(h.eventAt);
    const at = parseDate(h.sentAt);
    if (!ev || !at || at > today) {
      return { ok: false, reason: 'bad_notice_history' };
    }
    if (seenIds.has(h.noticeId)) {
      return { ok: false, reason: 'bad_notice_history' };
    }
    seenIds.add(h.noticeId);
    if (h.kind !== kind || iso(ev) !== eventAtIso) continue;
    const slot = `${h.kind}:${h.eventAt}:${h.offsetDays}`;
    if (seenSlots.has(slot)) return { ok: false, reason: 'bad_notice_history' };
    seenSlots.add(slot);
    sent.push(h);
  }
  return { ok: true, sent };
}

/**
 * 通知判定（只判定不真发、不落库）。
 * 入参 { accountId, tier, isAdmin?, today, kind（KINDS 之一）,
 *   eventAt（事件日：扣款日/生效日/到期日/冻结日等）,
 *   channels?（默认 ['in_app']，须含 in_app、只许 CHANNELS 内）,
 *   contentFields（内容已含字段数组，须覆盖该类 requiredFields）,
 *   optedOutKinds?（用户退订的种类数组；essential 退订被忽略明标）,
 *   noticeHistory（必传数组）, policy? }
 * 返回 decision: send_now / send_now_late（迟发，扣款/涨价类带
 * proceedingBlockedUntil）/ already_sent（幂等）/ not_due_yet /
 * opted_out（仅提醒类）/ not_applicable / stop。
 */
function noticeDecision(input) {
  const o = input || {};
  const idx = tierIndex(o.tier);
  const pol = validateNoticePolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const meta = KINDS[o.kind];
  if (!meta) return stop('bad_kind');
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const ev = parseDate(o.eventAt);
  if (!ev) return stop('bad_event_at');
  const eventAt = iso(ev);
  const base = { ok: true, charge: 0, price: null, kind: o.kind,
    essential: meta.essential, venue: meta.venue, eventAt,
    dataAfter: 'readonly_keep' };
  if (o.isAdmin === true) {
    return { ...base, decision: 'not_applicable',
      reason: 'admin_superset_no_billing_notice' };
  }
  if (meta.paidOnly && idx === 0) {
    return { ...base, decision: 'not_applicable',
      reason: 'free_tier_no_paid_notice' };
  }
  const channels = o.channels === undefined ? ['in_app'] : o.channels;
  if (!Array.isArray(channels) || channels.length === 0 ||
      channels.some((c) => !CHANNELS.includes(c)) ||
      new Set(channels).size !== channels.length) {
    return stop('bad_channels');
  }
  if (!channels.includes('in_app')) return stop('in_app_notice_required');
  if (!Array.isArray(o.contentFields)) return stop('content_fields_unknown');
  const missing = meta.requiredFields.filter(
    (f) => !o.contentFields.includes(f));
  if (missing.length > 0) {
    return stop('content_incomplete', { missingFields: missing });
  }
  const optedOut = o.optedOutKinds === undefined ? [] : o.optedOutKinds;
  if (!Array.isArray(optedOut) ||
      optedOut.some((k) => !KIND_IDS.includes(k))) {
    return stop('bad_opted_out_kinds');
  }
  const hist = normalizeNoticeHistory(o.noticeHistory, today, o.kind, eventAt);
  if (!hist.ok) return stop(hist.reason);
  const sentOffsets = new Set(hist.sent.map((h) => h.offsetDays));
  if (!meta.essential && optedOut.includes(o.kind)) {
    return { ...base, decision: 'opted_out', reason: 'reminder_opted_out',
      sentCount: hist.sent.length };
  }
  const schedule = noticeSchedule(o.kind, eventAt).items;
  const due = schedule.filter((s) => parseDate(s.dueDate) <= today);
  const unsentDue = due.filter((s) => !sentOffsets.has(s.offsetDays));
  if (unsentDue.length === 0) {
    if (due.length > 0) {
      return { ...base, decision: 'already_sent', duplicate: true,
        sentCount: hist.sent.length,
        nextDueDate: schedule.find(
          (s) => parseDate(s.dueDate) > today)?.dueDate ?? null };
    }
    return { ...base, decision: 'not_due_yet',
      nextDueDate: schedule[0].dueDate,
      daysUntilDue: diffDays(parseDate(schedule[0].dueDate), today) };
  }
  if (hist.sent.length >= pol.maxPerEvent) {
    return { ...base, decision: 'already_sent', duplicate: true,
      capped: true, sentCount: hist.sent.length };
  }
  // 到期未发中取最接近事件的一档（最紧迫），其余档位已被它覆盖，
  // 不补发连环轰炸；幂等键按档位钉死。
  const slot = unsentDue[unsentDue.length - 1];
  const leadDays = diffDays(ev, today);
  const late = leadDays < meta.minLeadDays;
  const result = { ...base,
    decision: late ? 'send_now_late' : 'send_now',
    offsetDays: slot.offsetDays, dueDate: slot.dueDate,
    leadDays, minLeadDays: meta.minLeadDays, channels: [...channels],
    sentCount: hist.sent.length,
    optOutIgnoredEssential: meta.essential && optedOut.includes(o.kind),
    idempotencyKey: `notice:${o.accountId}:${o.kind}:${eventAt}:${slot.offsetDays}` };
  if (late && meta.minLeadDays > 0) {
    // 通知迟到不等于可以照常推进：扣款/涨价须等够最小提前量，
    // 推进闸在邻件（auto_check 等），本件只明标最早推进日。
    result.proceedingBlockedUntil = iso(addDays(today, meta.minLeadDays));
    result.proceedingReferral = o.kind === 'auto_renew_charge'
      ? 'auto_check' : 'price_check';
  }
  return result;
}

/**
 * 通知状态派生（给界面巡检）：not_applicable / opted_out /
 * scheduled（未到期）/ due（到期未发）/ overdue（迟发未发，
 * essential 明标立即发）/ sent（本档已发、还有下一档）/
 * complete（全档已发）。入参同 noticeDecision（contentFields
 * 与 channels 可省，状态不查内容）。
 */
function noticeState(input) {
  const o = input || {};
  const d = noticeDecision({
    ...o,
    channels: o.channels === undefined ? ['in_app'] : o.channels,
    contentFields: o.contentFields === undefined && KINDS[o.kind]
      ? [...KINDS[o.kind].requiredFields] : o.contentFields,
  });
  if (!d.ok) return { ok: false, reason: d.reason };
  const phase = {
    not_applicable: 'not_applicable',
    opted_out: 'opted_out',
    not_due_yet: 'scheduled',
    send_now: 'due',
    send_now_late: 'overdue',
    already_sent: d.nextDueDate ? 'sent' : 'complete',
  }[d.decision];
  return { ok: true, phase, kind: d.kind, essential: d.essential,
    eventAt: d.eventAt, nextDueDate: d.nextDueDate ?? d.dueDate ?? null,
    note: phase === 'overdue' ? 'send_now' : null };
}

/**
 * 通知意图双闸 fail-closed：判定为 send_now/send_now_late +
 * 通知功能已开才出意图；只校验不真发。already_sent/opted_out/
 * not_due_yet/not_applicable 明标不冒充新发送。
 */
function validateNoticeIntent(input) {
  const o = input || {};
  const d = noticeDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason };
  if (d.decision !== 'send_now' && d.decision !== 'send_now_late') {
    return { ok: false, reason: d.decision, duplicate: d.duplicate === true };
  }
  if (o.noticeOpen !== true) return { ok: false, reason: 'notice_not_open' };
  return { ok: true, decision: d.decision, kind: d.kind,
    essential: d.essential, venue: d.venue, eventAt: d.eventAt,
    offsetDays: d.offsetDays, channels: d.channels,
    proceedingBlockedUntil: d.proceedingBlockedUntil ?? null,
    charge: 0, price: null, dataAfter: 'readonly_keep',
    idempotencyKey: d.idempotencyKey };
}

/**
 * 通知动作闸：发通知/查状态/退订提醒类放行；收费、退订
 * essential、营销冒充 essential、悄悄涨价/扣款、删通知记录、
 * 只发站外恒拒；直接扣款/直接涨价不在本件，恒转邻件判定
 * 不冒充已推进。
 */
function validateNoticeAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'charge_notice_fee') {
    return { ok: false, reason: 'notice_must_be_free' };
  }
  if (action === 'opt_out_essential') {
    return { ok: false, reason: 'essential_cannot_opt_out' };
  }
  if (action === 'marketing_as_essential') {
    return { ok: false, reason: 'marketing_not_essential' };
  }
  if (action === 'silent_price_change' || action === 'silent_charge') {
    return { ok: false, reason: 'notice_required' };
  }
  if (action === 'delete_notice_record' || action === 'delete_data') {
    return { ok: false, reason: 'never_auto_delete' };
  }
  if (action === 'external_only_notice') {
    return { ok: false, reason: 'in_app_notice_required' };
  }
  if (action === 'direct_charge') return { ok: false, reason: 'refer_auto_check' };
  if (action === 'direct_price_change') {
    return { ok: false, reason: 'refer_price_check' };
  }
  if (action === 'opt_out_reminder') {
    const meta = KINDS[o.kind];
    if (!meta) return { ok: false, reason: 'bad_kind' };
    if (meta.essential) return { ok: false, reason: 'essential_cannot_opt_out' };
    return { ok: true, action, kind: o.kind };
  }
  if (['send_notice', 'check_notice_state'].includes(action)) {
    return { ok: true, action };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  CHANNELS,
  KINDS,
  KIND_IDS,
  validateNoticePolicy,
  noticeSchedule,
  noticeDecision,
  noticeState,
  validateNoticeIntent,
  validateNoticeAction,
};
