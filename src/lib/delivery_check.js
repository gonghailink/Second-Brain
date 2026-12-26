'use strict';
/**
 * delivery_check.js — 会员订单交付/开通校验（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，市场=虚拟世界购物/开店/广告，交付恒
 * venue=shop、永不指市场；price=null 价格待定，本件不报价不扣款
 * （charge 恒 0，款已在订单面付清）、不删数据。与邻件分工：
 * shop_logic 管购买意图、upgrade/renew/rejoin 管资格判定、
 * refund_check 管退钱、invoice_check 管开票、entitlement 管
 * 功能授权资格——本件专管「已付订单把档位与时长交付到账号」
 * 本身：何时起算、到期日怎么叠、重复交付怎么幂等。
 * 铁律：未付款不交付（pending/cancelled 拒）、已退款不交付
 * （转 refund_check，不在本件决定退款）、不交付低于订单的档
 * （不许降档交付冒充）、交付延迟不吃用户天数（起算日=交付日
 * 不倒签到付款日）、同订单只交付一次（历史必传数组防重复叠
 * 时长）、账号冻结期暂缓交付不丢单（解冻后再交付，时长未
 * 起算）、当前更高档未到期时低档订单排期到期后生效（不提前
 * 剥夺已付权益）、管理员超集/免费档无交付。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长/
 * 到期日口径 + price_check 货币白名单防漂移）：不读 DOM、
 * 不联网、不存偏好、不碰支付、不发通知、不删数据。只给判定
 * 与交付回执草稿，交付落库永远不在本件；交付功能未开时
 * 意图一律 fail-closed。
 */
const { TIERS, tierById } = require('./tier_charts.js');
const { DURATIONS, expiryDate } = require('./shop_logic.js');
const { DEFAULT_CURRENCIES } = require('./price_check.js');

const DELIVERABLE_STATUSES = Object.freeze(['paid']);
const DAY = 86400000;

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
function isMoney(n) {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 &&
    Math.abs(n * 100 - Math.round(n * 100)) < 1e-9;
}
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop',
    charge: 0, price: null, dataAfter: 'readonly_keep', ...extra };
}

/**
 * 交付策略校验：未付款先交付、降档交付、交付收费、交付删
 * 数据、交付失败自动退款（退款须独立判定）恒拒，传反判错
 * 不静默修正；回执必备不可关。
 */
function validateDeliveryPolicy(policy) {
  const p = policy || {};
  if (p.deliverBeforePayment === true) return { ok: false, reason: 'payment_first' };
  if (p.deliverLowerTier === true) return { ok: false, reason: 'no_lower_tier_delivery' };
  if (p.deliveryFee === true) return { ok: false, reason: 'no_delivery_fee' };
  if (p.deleteDataOnDelivery === true) return { ok: false, reason: 'never_auto_delete' };
  if (p.autoRefundOnFailure === true) return { ok: false, reason: 'refund_decided_separately' };
  if (p.receiptRequired === false) return { ok: false, reason: 'receipt_required' };
  return { ok: true, deliverBeforePayment: false, deliverLowerTier: false,
    deliveryFee: false, deleteData: false, autoRefundOnFailure: false,
    receiptRequired: true };
}

/**
 * 交付历史归一：必须传数组，未知拒绝——不许靠漏传历史让
 * 同一订单重复交付叠时长。每条 { orderId, deliveredAt,
 * applied, expiresAtAfter? }；坏条目/同订单两条已生效整单
 * 判错。返回已生效订单 map（带原到期日供幂等回读）。
 */
function normalizeDeliveryHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'delivery_history_unknown' };
  const applied = new Map();
  for (const h of history) {
    if (!h || typeof h.orderId !== 'string' || h.orderId.trim() === '' ||
        typeof h.applied !== 'boolean') {
      return { ok: false, reason: 'bad_delivery_history' };
    }
    const at = parseDate(h.deliveredAt);
    if (!at || at > today) return { ok: false, reason: 'bad_delivery_history' };
    if (h.expiresAtAfter !== undefined && h.expiresAtAfter !== null &&
        !parseDate(h.expiresAtAfter)) {
      return { ok: false, reason: 'bad_delivery_history' };
    }
    if (h.applied) {
      if (applied.has(h.orderId)) return { ok: false, reason: 'bad_delivery_history' };
      applied.set(h.orderId, h);
    }
  }
  return { ok: true, applied };
}

/**
 * 交付判定（只判定不落库）。
 * 入参 { accountId, orderId, currentTier, currentExpiresAt?
 *   （当前付费档必填）, targetTier, durationMonths, orderStatus,
 *   amountPaid, currency, paidAt, today, isAdmin?,
 *   accountFrozen?, deliveryHistory（必传数组）, policy? }
 * 返回 decision: deliver_now / schedule_after_current（当前
 *   更高档未到期，低档排期）/ hold_frozen（冻结暂缓不丢单）/
 *   already_delivered（幂等）/ stop。
 * 起算口径：同档未到期从当前到期日叠加；升级/已到期/免费
 *   从交付日（today）起算不倒签付款日，延迟天数明标；
 *   低档排期从当前到期日起算。共同字段 charge 0、price null、
 *   entitlements 为目标档全集、refund 恒 not_decided_here。
 */
function deliveryDecision(input) {
  const o = input || {};
  const curIdx = tierIndex(o.currentTier);
  const tgtIdx = tierIndex(o.targetTier);
  const pol = validateDeliveryPolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (o.isAdmin) return stop('admin_superset');
  if (o.targetTier === 'free') return stop('free_tier');
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  if (typeof o.orderId !== 'string' || o.orderId.trim() === '') {
    return stop('bad_order_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const hist = normalizeDeliveryHistory(o.deliveryHistory, today);
  if (!hist.ok) return stop(hist.reason);
  if (hist.applied.has(o.orderId) || o.orderStatus === 'fulfilled') {
    const prev = hist.applied.get(o.orderId);
    return { decision: 'already_delivered', ok: true, duplicate: true,
      venue: 'shop', charge: 0, price: null, orderId: o.orderId,
      deliveredAt: prev ? prev.deliveredAt : null,
      expiresAtAfter: prev ? (prev.expiresAtAfter || null) : null,
      dataAfter: 'readonly_keep' };
  }
  if (o.orderStatus === 'refunded') {
    return stop('refunded_not_deliverable',
      { refund: 'not_decided_here' });
  }
  if (!DELIVERABLE_STATUSES.includes(o.orderStatus)) {
    return stop('order_not_paid',
      { orderStatus: o.orderStatus === undefined ? null : o.orderStatus });
  }
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return stop('bad_duration');
  }
  if (!isMoney(o.amountPaid)) return stop('price_pending');
  const currencies = Array.isArray(o.currencies) && o.currencies.length
    ? o.currencies : DEFAULT_CURRENCIES;
  if (typeof o.currency !== 'string' || !currencies.includes(o.currency)) {
    return stop('unknown_currency',
      { currency: o.currency === undefined ? null : o.currency });
  }
  const paidAt = parseDate(o.paidAt);
  if (!paidAt) return stop('bad_paid_at');
  if (paidAt > today) return stop('paid_in_future');
  let curExp = null;
  if (o.currentTier !== 'free') {
    curExp = parseDate(o.currentExpiresAt);
    if (!curExp) return stop('bad_current_expires_at');
  }
  const tier = tierById(o.targetTier);
  const entitlements = Object.freeze({
    storage: tier.storage, chartCount: tier.chartCount,
    deepData: tier.deepData });
  const delayDays = Math.round((today - paidAt) / DAY);
  if (o.accountFrozen === true) {
    return { decision: 'hold_frozen', ok: true, venue: 'shop',
      charge: 0, price: null, orderId: o.orderId,
      targetTier: o.targetTier, durationMonths: o.durationMonths,
      startsAt: null, expiresAtAfter: null, entitlements,
      delayDays, note: 'deliver_after_unfreeze_duration_not_started',
      dataAfter: 'readonly_keep',
      idempotencyKey: `delivery:${o.accountId}:${o.orderId}` };
  }
  const currentActive = curExp !== null && curExp >= today;
  let decision = 'deliver_now';
  let startsAt;
  if (currentActive && tgtIdx < curIdx) {
    decision = 'schedule_after_current';
    startsAt = o.currentExpiresAt;
  } else if (currentActive && tgtIdx === curIdx) {
    startsAt = o.currentExpiresAt; // 同档叠加不丢已付剩余
  } else {
    startsAt = iso(today); // 升级/已到期/免费：交付日起算不倒签
  }
  return { decision, ok: true, venue: 'shop', charge: 0, price: null,
    orderId: o.orderId, fromTier: o.currentTier,
    targetTier: o.targetTier, durationMonths: o.durationMonths,
    startsAt, expiresAtAfter: expiryDate(startsAt, o.durationMonths),
    entitlements, delayDays,
    creditForRemaining: currentActive && tgtIdx > curIdx
      ? 'not_decided_here' : null,
    refund: 'not_decided_here', dataAfter: 'writable_restored',
    idempotencyKey: `delivery:${o.accountId}:${o.orderId}` };
}

/**
 * 交付回执草稿（只备稿不交付）：判定可交付/排期才出，
 * status 恒 draft_not_delivered，明标未交付；宿主真交付
 * 落库后才回填 deliveredAt（不在本件）。
 */
function buildDeliveryReceipt(input) {
  const o = input || {};
  const d = deliveryDecision(o);
  if (d.decision === 'already_delivered') {
    return { ok: true, duplicate: true, reason: 'already_delivered',
      receipt: null };
  }
  if (!d.ok) return { ok: false, reason: d.reason || 'not_deliverable',
    receipt: null };
  if (d.decision === 'hold_frozen') {
    return { ok: false, reason: 'hold_frozen', receipt: null };
  }
  const tier = tierById(o.targetTier);
  const duration = DURATIONS.find((x) => x.months === o.durationMonths);
  return { ok: true, receipt: {
    status: 'draft_not_delivered', deliveredAt: null, venue: 'shop',
    orderId: o.orderId, tier: o.targetTier,
    itemLabel: `会员${tier.label}·${duration.label}`,
    durationMonths: o.durationMonths, startsAt: d.startsAt,
    expiresAtAfter: d.expiresAtAfter, entitlements: d.entitlements,
    charge: 0, price: null,
    idempotencyKey: d.idempotencyKey } };
}

/**
 * 交付状态派生（给界面巡检）：admin/free/pending_delivery/
 * scheduled/hold_frozen/delivered。只派生不交付。
 */
function deliveryState(input) {
  const o = input || {};
  tierIndex(o.currentTier);
  if (o.isAdmin) return { ok: true, phase: 'admin' };
  if (o.targetTier === undefined || o.orderStatus === undefined) {
    return { ok: true, phase: o.currentTier === 'free' ? 'free' : 'active',
      effectiveTier: o.currentTier };
  }
  const d = deliveryDecision(o);
  if (d.decision === 'already_delivered') {
    return { ok: true, phase: 'delivered', expiresAtAfter: d.expiresAtAfter };
  }
  if (d.decision === 'hold_frozen') return { ok: true, phase: 'hold_frozen' };
  if (d.decision === 'schedule_after_current') {
    return { ok: true, phase: 'scheduled', startsAt: d.startsAt,
      expiresAtAfter: d.expiresAtAfter };
  }
  if (d.decision === 'deliver_now') {
    return { ok: true, phase: 'pending_delivery', startsAt: d.startsAt,
      expiresAtAfter: d.expiresAtAfter };
  }
  return { ok: false, reason: d.reason || 'not_deliverable' };
}

/**
 * 交付意图双闸 fail-closed：判定可交付/排期 + 交付功能已开
 * 才出意图；只校验不落库。already_delivered/hold 明标不
 * 冒充新交付。
 */
function validateDeliveryIntent(input) {
  const o = input || {};
  const d = deliveryDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason };
  if (d.decision === 'already_delivered') {
    return { ok: false, reason: 'already_delivered', duplicate: true };
  }
  if (d.decision === 'hold_frozen') {
    return { ok: false, reason: 'hold_frozen' };
  }
  if (o.deliveryOpen !== true) return { ok: false, reason: 'delivery_not_open' };
  return { ok: true, decision: d.decision, venue: 'shop',
    orderId: d.orderId, targetTier: d.targetTier,
    startsAt: d.startsAt, expiresAtAfter: d.expiresAtAfter,
    charge: 0, price: null, idempotencyKey: d.idempotencyKey };
}

/**
 * 交付动作闸：deliver 走判定；未付款交付/降档交付/交付
 * 收费/删数据恒拒；refund 恒转出本件独立判定；重复交付
 * 明标 duplicate 不再叠时长。
 */
function validateDeliveryAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (action === 'charge_delivery_fee') {
    return { ok: false, reason: 'no_delivery_fee' };
  }
  if (action === 'deliver_lower_tier') {
    return { ok: false, reason: 'no_lower_tier_delivery' };
  }
  if (action === 'refund') {
    return { ok: false, reason: 'refund_not_decided_here',
      refund: 'not_decided_here' };
  }
  if (action === 'deliver' || action === 'deliver_before_payment') {
    const d = deliveryDecision(o);
    if (action === 'deliver_before_payment' && d.decision !== 'deliver_now' &&
        d.decision !== 'schedule_after_current') {
      return { ok: false, reason: 'payment_first' };
    }
    if (!d.ok) return { ok: false, reason: d.reason };
    if (d.decision === 'already_delivered') {
      return { ok: false, reason: 'already_delivered', duplicate: true };
    }
    if (d.decision === 'hold_frozen') {
      return { ok: false, reason: 'hold_frozen' };
    }
    return { ok: true, action: 'deliver', decision: d.decision,
      startsAt: d.startsAt, expiresAtAfter: d.expiresAtAfter };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  DELIVERABLE_STATUSES,
  validateDeliveryPolicy,
  deliveryDecision,
  buildDeliveryReceipt,
  deliveryState,
  validateDeliveryIntent,
  validateDeliveryAction,
};
