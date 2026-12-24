'use strict';
/**
 * receipt_check.js — 会员付款收据校验（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，市场=虚拟世界购物/开店/广告；收据只开
 * 会员订单，venue 恒 shop、永不指市场；price=null 价格待定，
 * 本件不报价不扣款（charge 恒 0）、不删数据。与邻件分工：
 * invoice_check 管税务发票草稿（收据不是发票、不得冒充发票抵扣）、
 * delivery_check 管已付订单交付开通、refund_check 管退钱、
 * notice_check 管通知本身——本件专管「付款收据」本身：谁能拿、
 * 金额对不对平、重复索取怎么幂等、退款后怎么作废、补发副本
 * 怎么标。铁律：未付款无收据（pending/cancelled/expired 拒）、
 * 免费档/管理员超集无付款无收据、全额退款后原收据必须作废
 * 不许再补发冒充有效、部分退款须出更正收据不许沿用原额、
 * 同一订单只有一张原始收据（历史必传数组，未知拒绝，不许靠
 * 漏传增生第二张）、补发只是副本（同号、明标 copy，不新编
 * 号）、收据金额与实付分位对平（复用 invoice 金额口径防漂移）、
 * 站内收据恒可查（只发邮件、用户没看邮箱不算交付到位）、
 * 收据记录留痕永不自动删除。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长表 +
 * price_check 货币白名单 + invoice_check 金额对平防漂移）：
 * 不读 DOM、不联网、不存偏好、不碰支付、不真发收据、不删
 * 数据。只给判定与收据草稿，编号生成、落库、投递永远不在
 * 本件；收据功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS } = require('./shop_logic.js');
const { DEFAULT_CURRENCIES } = require('./price_check.js');
const { validateInvoiceTotals } = require('./invoice_check.js');

const RECEIPTABLE_STATUSES = Object.freeze(['paid', 'fulfilled']);
const CHANNELS = Object.freeze(['in_app', 'email']);
const DEFAULT_MAX_REISSUES = 5; // 补发副本上限防滥发，宿主可调小
const HARD_MAX_REISSUES = 20;
const MAX_PAYER_NAME = 120;
const REQUIRED_FIELDS = Object.freeze([
  'order_id', 'paid_at', 'item', 'amount_paid', 'currency',
  'payment_method_last4_or_channel', 'how_to_get_invoice',
]);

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
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop',
    charge: 0, price: null, dataAfter: 'readonly_keep', ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }

/**
 * 收据策略校验：收据收费、未付款先开收据、收据冒充发票、
 * 退款后仍有效、补发新编号、删收据记录、只发站外渠道恒拒，
 * 传反判错不静默修正；补发上限有界。
 */
function validateReceiptPolicy(policy) {
  const p = policy || {};
  if (p.chargeForReceipt === true) return { ok: false, reason: 'receipt_must_be_free' };
  if (p.receiptBeforePayment === true) return { ok: false, reason: 'payment_first' };
  if (p.receiptAsInvoice === true) return { ok: false, reason: 'receipt_is_not_invoice' };
  if (p.validAfterRefund === true) return { ok: false, reason: 'void_after_refund' };
  if (p.reissueNewNumber === true) return { ok: false, reason: 'reissue_same_number' };
  if (p.deleteRecords === true) return { ok: false, reason: 'records_kept' };
  if (p.externalOnly === true) return { ok: false, reason: 'in_app_required' };
  const m = p.maxReissues === undefined ? DEFAULT_MAX_REISSUES : p.maxReissues;
  if (!Number.isInteger(m) || m < 0 || m > HARD_MAX_REISSUES) {
    return { ok: false, reason: 'bad_max_reissues' };
  }
  return { ok: true, maxReissues: m, charge: 0, price: null,
    isInvoice: false, deleteData: false };
}

/**
 * 历史校验：必须传数组（未知拒绝，不许靠漏传增生第二张原始
 * 收据）；条目 {orderId, receiptId, status: issued|voided,
 * reissues?, issuedAt?}，同订单至多一条原始记录、坏条目整单拒。
 * 返回该订单既有记录或 null。
 */
function checkHistory(history, orderId) {
  if (!Array.isArray(history)) return { ok: false, reason: 'history_required' };
  let found = null;
  const seenOrders = new Set();
  for (const h of history) {
    if (!h || !isId(h.orderId) || !isId(h.receiptId) ||
        !['issued', 'voided'].includes(h.status)) {
      return { ok: false, reason: 'bad_history_entry' };
    }
    if (h.reissues !== undefined &&
        (!Number.isInteger(h.reissues) || h.reissues < 0)) {
      return { ok: false, reason: 'bad_history_entry' };
    }
    if (h.issuedAt !== undefined && !parseDate(h.issuedAt)) {
      return { ok: false, reason: 'bad_history_entry' };
    }
    if (seenOrders.has(h.orderId)) return { ok: false, reason: 'duplicate_original' };
    seenOrders.add(h.orderId);
    if (h.orderId === orderId) found = h;
  }
  return { ok: true, existing: found };
}

/**
 * 收据判定（只判定，不开收据）。
 * 入参 { tier, orderId, accountId, orderStatus, amountPaid,
 *        subtotal?, tax?, discount?, currency, durationMonths,
 *        payerName, paidAt, today?, channels?, history,
 *        isAdmin?, maxReissues?, currencies? }
 * 判定：issue_original（首开）/ reissue_copy（补发副本同号）/
 * void_required（已退款原收据须作废）/ amended_required
 * （部分退款须更正）/ 各 stop。金额对平复用 invoice 口径。
 */
function receiptDecision(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  const pol = validateReceiptPolicy({ maxReissues: o.maxReissues });
  if (!pol.ok) return stop(pol.reason);
  if (!isId(o.orderId)) return stop('bad_order_id');
  if (!isId(o.accountId)) return stop('bad_account_id');
  const hist = checkHistory(o.history, o.orderId);
  if (!hist.ok) return stop(hist.reason);
  if (o.isAdmin) return stop('admin_superset');
  if (o.tier === 'free') return stop('free_tier');
  if (o.orderStatus === 'refunded') {
    // 全额退款：原收据作废，不补发、不新开；无原收据也明标无需开
    return { decision: 'void_required', ok: true, venue: 'shop',
      charge: 0, price: null, receiptId: hist.existing ? hist.existing.receiptId : null,
      alreadyVoided: !!(hist.existing && hist.existing.status === 'voided'),
      nextStep: 'refund_check' };
  }
  if (o.orderStatus === 'partially_refunded') {
    return { decision: 'amended_required', ok: true, venue: 'shop',
      charge: 0, price: null,
      receiptId: hist.existing ? hist.existing.receiptId : null,
      reason: 'partial_refund_amend_amount', nextStep: 'refund_check' };
  }
  if (!RECEIPTABLE_STATUSES.includes(o.orderStatus)) {
    return stop('order_not_receiptable',
      { orderStatus: o.orderStatus === undefined ? null : o.orderStatus });
  }
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return stop('bad_duration');
  }
  const currencies = Array.isArray(o.currencies) && o.currencies.length
    ? o.currencies : DEFAULT_CURRENCIES;
  if (typeof o.currency !== 'string' || !currencies.includes(o.currency)) {
    return stop('unknown_currency',
      { currency: o.currency === undefined ? null : o.currency });
  }
  if (typeof o.payerName !== 'string' || !o.payerName.trim() ||
      o.payerName.trim().length > MAX_PAYER_NAME) {
    return stop('bad_payer_name');
  }
  const paidAt = parseDate(o.paidAt);
  if (!paidAt) return stop('bad_paid_at');
  if (o.today !== undefined) {
    const today = parseDate(o.today);
    if (!today) return stop('bad_today');
    if (paidAt > today) return stop('paid_in_future');
  }
  const channels = o.channels === undefined ? ['in_app'] : o.channels;
  if (!Array.isArray(channels) || !channels.length ||
      channels.some((c) => !CHANNELS.includes(c))) {
    return stop('bad_channels');
  }
  if (!channels.includes('in_app')) return stop('in_app_required');
  const totals = validateInvoiceTotals(o);
  if (!totals.ok) return stop(totals.reason, { totals });
  const idempotencyKey = `receipt:${o.accountId}:${o.orderId}`;
  if (hist.existing) {
    if (hist.existing.status === 'voided') {
      return stop('receipt_voided', { receiptId: hist.existing.receiptId });
    }
    const reissues = hist.existing.reissues || 0;
    if (reissues >= pol.maxReissues) {
      return stop('reissue_limit', { receiptId: hist.existing.receiptId,
        reissues, maxReissues: pol.maxReissues });
    }
    return { decision: 'reissue_copy', ok: true, venue: 'shop',
      charge: 0, price: null, isInvoice: false,
      receiptId: hist.existing.receiptId, // 副本同号，不新编号
      copy: true, reissueNumber: reissues + 1,
      maxReissues: pol.maxReissues, channels, totals, idempotencyKey };
  }
  return { decision: 'issue_original', ok: true, venue: 'shop',
    charge: 0, price: null, isInvoice: false, copy: false,
    receiptId: null, // 编号由宿主生成，本件不编
    channels, totals, idempotencyKey,
    requiredFields: REQUIRED_FIELDS };
}

/**
 * 备收据草稿（只备稿，不开收据、不生成编号）：
 * status 恒 draft_not_issued、明标不是发票、发票入口指
 * invoice_check；补发草稿带原号与 copy 标记。
 */
function buildReceiptDraft(input) {
  const o = input || {};
  const d = receiptDecision(o);
  if (!d.ok || !['issue_original', 'reissue_copy'].includes(d.decision)) {
    return { ok: d.ok, decision: d.decision, reason: d.reason || null, draft: null };
  }
  const tier = TIERS[tierIndex(o.tier)];
  const duration = DURATIONS.find((x) => x.months === o.durationMonths);
  return { ok: true, decision: d.decision, draft: {
    status: 'draft_not_issued',
    receiptId: d.receiptId,
    copy: d.copy,
    reissueNumber: d.copy ? d.reissueNumber : 0,
    venue: 'shop',
    isInvoice: false,
    invoiceHint: 'invoice_check', // 要发票走发票件，收据不冒充
    orderId: o.orderId,
    accountId: o.accountId,
    payerName: o.payerName.trim(),
    itemLabel: `会员${tier.label}·${duration.label}`,
    tier: o.tier,
    durationMonths: o.durationMonths,
    paidAt: o.paidAt,
    currency: o.currency,
    subtotal: d.totals.subtotal,
    tax: d.totals.tax,
    discount: d.totals.discount,
    total: d.totals.total,
    amountPaid: d.totals.amountPaid,
    channels: d.channels,
    requiredFields: REQUIRED_FIELDS,
    charge: 0,
    price: null, // 价表待定，金额以订单实付对平为准，不冒充定价
  } };
}

/** 收据状态派生（给界面巡检）：none/issued/voided/amended/void。 */
function receiptState(input) {
  const o = input || {};
  const d = receiptDecision(o);
  const map = { issue_original: 'none', reissue_copy: 'issued',
    void_required: 'void', amended_required: 'amended' };
  return { state: map[d.decision] || 'blocked', decision: d.decision,
    reason: d.reason || null, venue: 'shop', price: null };
}

/**
 * 开收据执行意图校验（fail-closed，只校验不开）：
 * 判定可开 + 收据功能已开（receiptOpen === true）才出 intent；
 * 未开（默认）永远不过——保留域闸，不是 bug。作废/更正
 * 意图不在本件，恒转邻件。
 */
function validateReceiptIntent(input) {
  const o = input || {};
  const built = buildReceiptDraft(o);
  if (!built.draft) {
    return { ok: false, decision: built.decision,
      reason: built.reason || 'not_receiptable' };
  }
  if (o.receiptOpen !== true) {
    return { ok: false, reason: 'receipt_not_open', draft: built.draft };
  }
  return { ok: true, intent: { venue: 'shop', decision: built.decision,
    orderId: o.orderId, receiptId: built.draft.receiptId,
    copy: built.draft.copy, total: built.draft.total,
    currency: o.currency, draftStatus: 'draft_not_issued' } };
}

/**
 * 动作校验：开原始/补发副本/查收据放行；收费/未付先开/
 * 冒充发票/退款后补发/补发新号/删记录/只发站外恒拒；
 * 直接开票转 invoice_check、直接退款转 refund_check。
 */
function validateReceiptAction(action) {
  const a = action || {};
  const allow = ['issue_receipt', 'reissue_copy', 'view_receipt'];
  if (allow.includes(a.type)) return { ok: true, type: a.type, venue: 'shop' };
  const deny = {
    charge_for_receipt: 'receipt_must_be_free',
    receipt_before_payment: 'payment_first',
    receipt_as_invoice: 'receipt_is_not_invoice',
    reissue_after_refund: 'void_after_refund',
    reissue_new_number: 'reissue_same_number',
    delete_receipt_records: 'records_kept',
    external_only_delivery: 'in_app_required',
  };
  if (deny[a.type]) return { ok: false, reason: deny[a.type] };
  if (a.type === 'issue_invoice') {
    return { ok: false, reason: 'use_invoice_check', nextStep: 'invoice_check' };
  }
  if (a.type === 'refund_order') {
    return { ok: false, reason: 'use_refund_check', nextStep: 'refund_check' };
  }
  return { ok: false, reason: 'unknown_action' };
}

module.exports = {
  RECEIPTABLE_STATUSES,
  CHANNELS,
  DEFAULT_MAX_REISSUES,
  HARD_MAX_REISSUES,
  REQUIRED_FIELDS,
  validateReceiptPolicy,
  receiptDecision,
  buildReceiptDraft,
  receiptState,
  validateReceiptIntent,
  validateReceiptAction,
};
