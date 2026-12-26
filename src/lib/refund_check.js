'use strict';
/**
 * refund_check.js — 会员退款校验（商店大类纯逻辑）
 *
 * 定版口径：
 *  - 退款只退会员订单（商店买会员），市场购物/开店/广告退款不走本件，
 *    venue 恒 shop、永不指市场。免费档无款可退；管理员超集无购买、无退款。
 *  - AI 备单、人工批准、掌舵人默认裁决：本件只算资格与金额、备审批单，
 *    永不自动批准、永不打款。approvedBy 必须是人工裁决人，AI/自动
 *    批准一律拒（auto_approve_forbidden / approver_not_human）。
 *  - 金额只退未用部分（unearned）：按剩余天数/总天数折算实付金额，
 *    已用部分不退；全额退款只在未开始使用（剩余=全部）时自然成立，
 *    不另开全额后门。退款额永不超过实付、永不为负。
 *  - 订单状态只有 paid/fulfilled 可退；pending/cancelled/expired 拒，
 *    refunded 重复申请判 duplicate 幂等（不二次退款、不二次回收）。
 *  - 退款后降回免费档，超额数据只读保留、永不自动删除（数据主权），
 *    可读/可导出，续费去商店。
 *  - price=null 价格待定、支付/退款通道未开：实付金额未知或通道未开时
 *    意图一律 fail-closed 拒绝，不冒充可退。定价与开通属保留域。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付通道、不打款、不删数据。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const MAX_WINDOW_DAYS = 365; // 申请窗口配置上限防误配无限期，宿主可调小不可调大
const REFUNDABLE_STATUSES = Object.freeze(['paid', 'fulfilled']);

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
function money(n) { return Math.round(n * 100) / 100; }
function isMoney(n) {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 &&
    Math.abs(n * 100 - Math.round(n * 100)) < 1e-9; // 三位小数判错不静默改额
}

/**
 * 退款策略校验：windowDays 宿主配置整数 0..MAX_WINDOW_DAYS
 * （0 = 不开放自助申请窗口，仍可人工裁决，明标 noWindow）；
 * humanApproval 恒 true、autoApprove 恒 false，传 true 判错不静默修正。
 */
function validateRefundPolicy(policy) {
  const p = policy || {};
  if (p.autoApprove === true) return { ok: false, reason: 'auto_approve_forbidden' };
  if (p.humanApproval === false) return { ok: false, reason: 'human_approval_required' };
  const w = p.windowDays === undefined ? 0 : p.windowDays;
  if (!Number.isInteger(w) || w < 0 || w > MAX_WINDOW_DAYS) {
    return { ok: false, reason: 'bad_window_days' };
  }
  return { ok: true, windowDays: w, noWindow: w === 0,
    humanApproval: true, autoApprove: false, deleteData: false };
}

/**
 * 退款金额折算（只算不打款）：未用部分 = 实付 × 剩余天数/总天数。
 * 入参 { amountPaid, startsAt, expiresAt, today }
 * 未开始（today<=startsAt）剩余=全部；已到期剩余 0、金额 0 明标 expired。
 * 实付未知/非法（price=null 阶段）返回 amount=null 明标 price_pending，
 * 不猜金额。坏日期 fail-closed。
 */
function refundQuote(input) {
  const o = input || {};
  const start = parseDate(o.startsAt), exp = parseDate(o.expiresAt), today = parseDate(o.today);
  if (!start) return { ok: false, reason: 'bad_starts_at', amount: null };
  if (!exp) return { ok: false, reason: 'bad_expires_at', amount: null };
  if (!today) return { ok: false, reason: 'bad_today', amount: null };
  const totalDays = Math.round((exp - start) / DAY);
  if (totalDays <= 0) return { ok: false, reason: 'bad_period', amount: null };
  const remainingDays = Math.max(0, Math.min(totalDays, Math.round((exp - today) / DAY)));
  const usedDays = totalDays - remainingDays;
  if (!isMoney(o.amountPaid)) {
    return { ok: false, reason: 'price_pending', amount: null,
      totalDays, usedDays, remainingDays };
  }
  const amount = remainingDays === 0 ? 0
    : Math.min(o.amountPaid, money(o.amountPaid * remainingDays / totalDays));
  return { ok: true, amount, amountPaid: o.amountPaid,
    totalDays, usedDays, remainingDays, expired: remainingDays === 0 };
}

/**
 * 退款资格判定（AI 备单面：只判定+备单，不批准不打款）。
 * 入参 { tier, orderStatus, amountPaid, startsAt, expiresAt, today,
 *        windowDays?, isAdmin?, alreadyRefunded? }
 * 返回 eligible / duplicate / 各拒绝 reason；eligible 时带 quote 与
 * 审批单骨架 approval:{ preparedBy:'ai', approver:null, status:'pending_human' }。
 */
function refundEligibility(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  const pol = validateRefundPolicy({ windowDays: o.windowDays });
  if (!pol.ok) return { ok: false, eligible: false, reason: pol.reason };
  if (o.isAdmin) return { ok: false, eligible: false, reason: 'admin_superset' };
  if (o.tier === 'free') return { ok: false, eligible: false, reason: 'free_tier' };
  if (o.alreadyRefunded === true || o.orderStatus === 'refunded') {
    return { ok: true, eligible: false, duplicate: true, reason: 'already_refunded',
      amount: 0, venue: 'shop' }; // 幂等：不二次退款
  }
  if (!REFUNDABLE_STATUSES.includes(o.orderStatus)) {
    return { ok: false, eligible: false, reason: 'order_not_refundable',
      orderStatus: o.orderStatus === undefined ? null : o.orderStatus };
  }
  const start = parseDate(o.startsAt), today = parseDate(o.today);
  if (start && today && pol.windowDays > 0 &&
      Math.round((today - start) / DAY) > pol.windowDays) {
    return { ok: false, eligible: false, reason: 'outside_window',
      windowDays: pol.windowDays };
  }
  const quote = refundQuote(o);
  if (!quote.ok) return { ok: false, eligible: false, reason: quote.reason, quote };
  if (quote.amount <= 0) {
    return { ok: false, eligible: false, reason: 'nothing_unearned', quote };
  }
  return { ok: true, eligible: true, duplicate: false, quote,
    amount: quote.amount, venue: 'shop',
    approval: { preparedBy: 'ai', approver: null, status: 'pending_human' },
    afterRefund: { fallbackTier: 'free', dataAction: 'readonly_keep',
      permissions: { read: true, write: false, exportData: true, renewVenue: 'shop' } } };
}

/**
 * 退款执行意图校验（fail-closed，只校验不打款不降档）：
 * 资格过 + 人工裁决人批准（approverRole='human' 且 approvedBy 非空，
 * AI/自动批准拒）+ 退款通道已开，三者齐才出 intent。
 * 通道未开（默认）永远不过——保留域闸，不是 bug。
 */
function validateRefundIntent(input) {
  const o = input || {};
  const el = refundEligibility(o);
  if (el.duplicate) return { ok: true, duplicate: true, reason: 'already_refunded', amount: 0 };
  if (!el.eligible) return { ok: false, reason: el.reason || 'not_eligible' };
  if (o.autoApprove === true || o.approverRole === 'ai' || o.approverRole === 'auto') {
    return { ok: false, reason: 'auto_approve_forbidden' };
  }
  if (o.approverRole !== 'human' || typeof o.approvedBy !== 'string' || !o.approvedBy.trim()) {
    return { ok: false, reason: 'human_approval_required' };
  }
  if (o.refundChannelOpen !== true) return { ok: false, reason: 'refund_channel_not_open' };
  return { ok: true, intent: { venue: 'shop', tier: o.tier, amount: el.amount,
    approvedBy: o.approvedBy.trim(), preparedBy: 'ai',
    fallbackTier: 'free', dataAction: 'readonly_keep' } };
}

module.exports = {
  MAX_WINDOW_DAYS,
  REFUNDABLE_STATUSES,
  validateRefundPolicy,
  refundQuote,
  refundEligibility,
  validateRefundIntent,
};
