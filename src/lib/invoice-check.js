'use strict';
/**
 * invoice_check.js — 会员订单发票/收据校验（商店大类纯逻辑）
 *
 * 定版口径：
 *  - 发票只开会员订单（商店买会员），市场购物/开店/广告票据不走本件，
 *    venue 恒 shop、永不指市场。免费档无款不开票；管理员超集无购买不开票。
 *  - 只有已付款订单（paid/fulfilled）可开；pending/cancelled/expired 拒，
 *    refunded 须走红字/作废流程（credit_note_required），不许再开新票。
 *    同一订单重复开票判 duplicate 幂等，不增生第二张。
 *  - 金额必须与实付对平：小计 + 税额 - 折扣 = 总额 = 实付，分位精度，
 *    三位小数判错不静默改额。税率/税额由宿主按当地规则传入，
 *    本件不写死任何税率、不做税务判断，只验算术与对平。
 *  - price=null 价格待定、开票通道未开：实付未知或通道未开时意图
 *    一律 fail-closed 拒绝，不冒充已开票。定价与开通属保留域。
 *  - 本件只校验与备草稿（status=draft_not_issued），永不真开票、
 *    不生成票号、不联网、不存偏好、不碰支付、不删数据。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长表 +
 * price_check 货币白名单防漂移）。
 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS } = require('./shop_logic.js');
const { DEFAULT_CURRENCIES } = require('./price_check.js');

const INVOICEABLE_STATUSES = Object.freeze(['paid', 'fulfilled']);
const MAX_BUYER_NAME = 120; // 抬头长度上限防误填整段文本，宿主可调小不可调大
const MAX_REQUEST_WINDOW_DAYS = 365; // 申请窗口配置上限防误配无限期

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
function isMoney(n, { allowZero = false } = {}) {
  return typeof n === 'number' && Number.isFinite(n) &&
    (allowZero ? n >= 0 : n > 0) &&
    Math.abs(n * 100 - Math.round(n * 100)) < 1e-9; // 三位小数判错不静默改额
}
function cents(n) { return Math.round(n * 100); }

/**
 * 开票策略校验：requestWindowDays 宿主配置整数 0..MAX（0 = 不设自助
 * 申请窗口、仍可人工处理，明标 noWindow）；autoIssue 恒 false，
 * 传 true 判错不静默修正——开票须经宿主通道与人工/合规流程。
 */
function validateInvoicePolicy(policy) {
  const p = policy || {};
  if (p.autoIssue === true) return { ok: false, reason: 'auto_issue_forbidden' };
  const w = p.requestWindowDays === undefined ? 0 : p.requestWindowDays;
  if (!Number.isInteger(w) || w < 0 || w > MAX_REQUEST_WINDOW_DAYS) {
    return { ok: false, reason: 'bad_request_window_days' };
  }
  return { ok: true, requestWindowDays: w, noWindow: w === 0,
    autoIssue: false, deleteData: false };
}

/**
 * 金额对平校验（只验算术，不判税率对错）：
 * subtotal + tax - discount === total === amountPaid（分位精确）。
 * tax/discount 缺省 0；任一金额非法/三位小数/负数 fail-closed。
 * 实付未知（price=null 阶段）明标 price_pending，不猜金额。
 */
function validateInvoiceTotals(input) {
  const o = input || {};
  if (!isMoney(o.amountPaid)) return { ok: false, reason: 'price_pending', total: null };
  const subtotal = o.subtotal === undefined ? o.amountPaid : o.subtotal;
  const tax = o.tax === undefined ? 0 : o.tax;
  const discount = o.discount === undefined ? 0 : o.discount;
  if (!isMoney(subtotal)) return { ok: false, reason: 'bad_subtotal', total: null };
  if (!isMoney(tax, { allowZero: true })) return { ok: false, reason: 'bad_tax', total: null };
  if (!isMoney(discount, { allowZero: true })) {
    return { ok: false, reason: 'bad_discount', total: null };
  }
  const totalCents = cents(subtotal) + cents(tax) - cents(discount);
  if (totalCents !== cents(o.amountPaid)) {
    return { ok: false, reason: 'total_mismatch', total: totalCents / 100,
      amountPaid: o.amountPaid };
  }
  return { ok: true, subtotal, tax, discount, total: o.amountPaid,
    amountPaid: o.amountPaid };
}

/**
 * 开票资格判定（只判定，不开票）。
 * 入参 { tier, orderStatus, amountPaid, currency, durationMonths,
 *        buyerName, paidAt?, today?, requestWindowDays?, isAdmin?,
 *        alreadyInvoiced?, currencies? }
 * 返回 eligible / duplicate / 各拒绝 reason；eligible 时带对平结果。
 */
function invoiceEligibility(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  const pol = validateInvoicePolicy({ requestWindowDays: o.requestWindowDays });
  if (!pol.ok) return { ok: false, eligible: false, reason: pol.reason };
  if (o.isAdmin) return { ok: false, eligible: false, reason: 'admin_superset' };
  if (o.tier === 'free') return { ok: false, eligible: false, reason: 'free_tier' };
  if (o.alreadyInvoiced === true) {
    return { ok: true, eligible: false, duplicate: true,
      reason: 'already_invoiced', venue: 'shop' }; // 幂等：不增生第二张
  }
  if (o.orderStatus === 'refunded') {
    return { ok: false, eligible: false, reason: 'credit_note_required',
      venue: 'shop' }; // 已退款走红字/作废，不开新票
  }
  if (!INVOICEABLE_STATUSES.includes(o.orderStatus)) {
    return { ok: false, eligible: false, reason: 'order_not_invoiceable',
      orderStatus: o.orderStatus === undefined ? null : o.orderStatus };
  }
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return { ok: false, eligible: false, reason: 'bad_duration' };
  }
  const currencies = Array.isArray(o.currencies) && o.currencies.length
    ? o.currencies : DEFAULT_CURRENCIES;
  if (typeof o.currency !== 'string' || !currencies.includes(o.currency)) {
    return { ok: false, eligible: false, reason: 'unknown_currency',
      currency: o.currency === undefined ? null : o.currency };
  }
  if (typeof o.buyerName !== 'string' || !o.buyerName.trim() ||
      o.buyerName.trim().length > MAX_BUYER_NAME) {
    return { ok: false, eligible: false, reason: 'bad_buyer_name' };
  }
  const paidAt = parseDate(o.paidAt), today = parseDate(o.today);
  if (o.paidAt !== undefined && !paidAt) {
    return { ok: false, eligible: false, reason: 'bad_paid_at' };
  }
  if (o.today !== undefined && !today) {
    return { ok: false, eligible: false, reason: 'bad_today' };
  }
  if (paidAt && today) {
    const ageDays = Math.round((today - paidAt) / 86400000);
    if (ageDays < 0) return { ok: false, eligible: false, reason: 'paid_in_future' };
    if (pol.requestWindowDays > 0 && ageDays > pol.requestWindowDays) {
      return { ok: false, eligible: false, reason: 'outside_window',
        requestWindowDays: pol.requestWindowDays };
    }
  }
  const totals = validateInvoiceTotals(o);
  if (!totals.ok) return { ok: false, eligible: false, reason: totals.reason, totals };
  return { ok: true, eligible: true, duplicate: false, venue: 'shop', totals };
}

/**
 * 备开票草稿（只备稿，不开票、不生成票号）：
 * 资格过才出 draft，status 恒 draft_not_issued、invoiceNumber 恒 null，
 * 明标未开；宿主经开票通道真开后才回填票号（不在本件）。
 */
function buildInvoiceDraft(input) {
  const o = input || {};
  const el = invoiceEligibility(o);
  if (el.duplicate) return { ok: true, duplicate: true, reason: 'already_invoiced', draft: null };
  if (!el.eligible) return { ok: false, reason: el.reason || 'not_eligible', draft: null };
  const tier = TIERS[tierIndex(o.tier)];
  const duration = DURATIONS.find((d) => d.months === o.durationMonths);
  return { ok: true, draft: {
    status: 'draft_not_issued',
    invoiceNumber: null,
    venue: 'shop',
    tier: o.tier,
    itemLabel: `会员${tier.label}·${duration.label}`,
    durationMonths: o.durationMonths,
    buyerName: o.buyerName.trim(),
    currency: o.currency,
    subtotal: el.totals.subtotal,
    tax: el.totals.tax,
    discount: el.totals.discount,
    total: el.totals.total,
    price: null, // 价表仍待定，草稿金额以订单实付对平为准，不冒充定价
  } };
}

/**
 * 开票执行意图校验（fail-closed，只校验不开票）：
 * 资格过 + 开票通道已开（invoiceChannelOpen === true），两者齐才出 intent。
 * 通道未开（默认）永远不过——保留域闸，不是 bug。
 */
function validateInvoiceIntent(input) {
  const o = input || {};
  const built = buildInvoiceDraft(o);
  if (built.duplicate) return { ok: true, duplicate: true, reason: 'already_invoiced' };
  if (!built.ok) return { ok: false, reason: built.reason || 'not_eligible' };
  if (o.invoiceChannelOpen !== true) {
    return { ok: false, reason: 'invoice_channel_not_open', draft: built.draft };
  }
  return { ok: true, intent: { venue: 'shop', tier: o.tier,
    total: built.draft.total, currency: o.currency,
    buyerName: built.draft.buyerName, draftStatus: 'draft_not_issued' } };
}

module.exports = {
  INVOICEABLE_STATUSES,
  MAX_BUYER_NAME,
  MAX_REQUEST_WINDOW_DAYS,
  validateInvoicePolicy,
  validateInvoiceTotals,
  invoiceEligibility,
  buildInvoiceDraft,
  validateInvoiceIntent,
};
