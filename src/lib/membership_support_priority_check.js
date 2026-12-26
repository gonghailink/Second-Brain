'use strict';
/** membership_support_priority_check.js — 会员支持优先级校验
 * （纯逻辑，图纸行:会员系统）
 * 与 notice（通知本身）/appeal（申诉裁定）/dunning（逾期催收）/
 * seat_allocation（席位）分工：本件专管「支持工单排队顺序
 * 怎样按档位与紧急度判定」，防免费用户被压到永不处理、
 * 防花钱插队、防 essential 问题被档位耽误。
 * 铁律：
 *  - essential 类（账单/安全/申诉/账号锁定）永不按档位
 *    压队：免费档与付费档同一紧急地板分，退订/降档也
 *    不影响；被封账号照样可走申诉/安全类；
 *  - 档位只影响普通咨询（how_to/feature_request）的排队
 *    权重：权重表宿主下发、须全档齐、单调不减、有界
 *    （草案默认 free0/entry10/medium20/advanced30，未定版
 *    不冒充承诺），免费档权重恒 0 不许负权重压队；
 *  - 永不卖插队：付费买队列位置、加急费策略层判错，
 *    优先级只来自紧急度+档位权重派生复算，声明分对不
 *    上判错给派生值；
 *  - 响应时限宿主下发有界，essential 类时限不许因档位
 *    拉长：声明时限超宿主上限判错；
 *  - 同 ticketId 幂等 already_queued，同号换类别判错；
 *    管理员超集走内部通道不用排队优先级；去商店升档
 *    永不去市场，矩阵社交 OFF_RESERVED 不因支持解锁；
 *    price=null、sellable=0、charge=0；凭证字段递归拒绝
 *    只报字段名。本件只判定不落库不真排队不真回复。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const DEFAULT_WEIGHTS = Object.freeze(
  { free: 0, entry: 10, medium: 20, advanced: 30 });
const MAX_WEIGHT = 50;
const ESSENTIAL = ['billing', 'safety', 'appeal', 'account_lock'];
const CATEGORIES = [...ESSENTIAL, 'how_to', 'feature_request'];
const ESSENTIAL_FLOOR = 80;
const MAX_SCORE = 100;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer'];

function findCredential(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const hit = findCredential(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    priorityGranted: false, queueJumpSold: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function weightTable(overrides) {
  const table = { ...DEFAULT_WEIGHTS, ...(overrides || {}) };
  let prev = 0;
  for (const id of TIER_IDS) {
    const v = table[id];
    if (!Number.isInteger(v) || v < 0 || v > MAX_WEIGHT) return null;
    if (v < prev) return null;
    prev = v;
  }
  if (table.free !== 0) return null;
  return table;
}
function validateSupportPolicy(p = {}) {
  const errors = [];
  if (p.paywallEssentialSupport)
    errors.push('essential_support_never_paywalled');
  if (p.freeNoSupport) errors.push('free_tier_keeps_baseline_support');
  if (p.sellQueueJump) errors.push('queue_jump_never_sold');
  if (p.essentialByTier)
    errors.push('essential_never_ranked_by_tier');
  if (p.negativeFreeWeight)
    errors.push('free_weight_never_negative');
  const weights = weightTable(p.weights);
  if (!weights) errors.push('weights_must_be_bounded_monotonic_free_zero');
  let maxSlaHours = 72;
  if (p.maxSlaHours !== undefined) {
    if (!Number.isInteger(p.maxSlaHours) ||
        p.maxSlaHours < 1 || p.maxSlaHours > 720)
      errors.push('max_sla_hours_out_of_bounds');
    else maxSlaHours = p.maxSlaHours;
  }
  return { ok: errors.length === 0, errors, weights, maxSlaHours,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipSupportPriority(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateSupportPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('support_upgrade_only_in_shop_never_market');
  if (!isId(input.accountId) || !isId(input.ticketId))
    return stop('account_and_ticket_id_required');
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  if (!CATEGORIES.includes(input.category))
    return stop('unknown_support_category');
  if (input.isAdmin)
    return stop('admin_superset_uses_internal_channel');
  const essential = ESSENTIAL.includes(input.category);
  if (input.accountBanned && !essential)
    return stop('banned_account_use_appeal_or_safety_first');
  if (input.paidQueueJump || input.expediteFeeCents > 0)
    return stop('queue_jump_never_sold');
  if (!Number.isInteger(input.urgency) ||
      input.urgency < 1 || input.urgency > 5)
    return stop('urgency_must_be_integer_1_to_5');
  if (input.existingTicketId !== undefined) {
    if (input.existingTicketId === input.ticketId) {
      if (input.existingCategory !== undefined &&
          input.existingCategory !== input.category)
        return stop('ticket_id_reused_with_different_category');
      return { ok: true, decision: 'already_queued', charge: 0,
        price: null, sellable: 0, destination: 'shop',
        priorityGranted: false, queueJumpSold: false,
        matrixSocial: 'OFF_RESERVED' };
    }
  }
  if (!Number.isInteger(input.hostSlaHours) ||
      input.hostSlaHours < 1 || input.hostSlaHours > pol.maxSlaHours)
    return stop('host_sla_hours_required_within_policy_cap');
  if (input.declaredSlaHours !== undefined &&
      input.declaredSlaHours !== input.hostSlaHours)
    return stop('declared_sla_mismatch', {
      derivedSlaHours: input.hostSlaHours });
  const base = input.urgency * 10;
  const derivedScore = essential
    ? Math.min(MAX_SCORE, Math.max(base, ESSENTIAL_FLOOR))
    : Math.min(MAX_SCORE, base + pol.weights[input.tier]);
  if (input.declaredScore !== undefined &&
      input.declaredScore !== derivedScore)
    return stop('declared_score_mismatch', { derivedScore });
  return { ok: true, decision: 'ready_to_queue', charge: 0,
    price: null, sellable: 0, destination: 'shop',
    priorityGranted: false, queueJumpSold: false,
    essential, tierWeightApplied: essential ? 0 : pol.weights[input.tier],
    derivedScore, slaHours: input.hostSlaHours,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipSupportPriority,
  validateSupportPolicy, DEFAULT_WEIGHTS, ESSENTIAL, CATEGORIES };
