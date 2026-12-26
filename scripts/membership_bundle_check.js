'use strict';
/** membership_bundle_check.js — 会员打包购买校验
 * （纯逻辑，图纸行:会员系统）
 * 与 coupon（优惠码）/loyalty（忠诚折扣）/addon（单买加量）/
 * checkout_preview（结账预览）分工：本件专管「会员+加量/
 * 数据接口/算力包打包一起买」的资格与金额派生，防强迫
 * 打包、防打包价藏价、防折扣叠加、防部分退款算不清。
 * 铁律：
 *  - 打包永不强迫：每件必须也可单独购买（单项付费与套餐
 *    打包双模式并行、用户选择），任一件不单卖即停；
 *  - 金额全派生：小计=各件宿主价之和，折扣=小计×bps 向下
 *    取整，总价=小计-折扣，声明数对不上即停；折扣上限
 *    草案默认 1500bps、宿主可配置 0–3000（未定版）；
 *  - 打包折扣永不与优惠码/忠诚/身份折扣叠加；
 *  - 恰一件付费会员（免费档不打包、试用/赠送期不打包、
 *    管理员超集不打包），各件同币种、同到期（co-term），
 *    矩阵社交 OFF_RESERVED 永不进打包；
 *  - 部分退款按各件占比派生分摊（向下取整、余数归会员件），
 *    分摊和恒等于总价，退款不超总价；
 *  - 开通须 paymentConfirmed+orderId，自动续费须另行新鲜
 *    同意；去商店永不去市场；price=null、sellable=0、
 *    charge=0；凭证字段递归拒绝只报字段名。
 * 本件只判定不落库不真开通不真收款。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const PAID_TIERS = TIER_IDS.filter((id) => id !== 'free');
const ITEM_KINDS = Object.freeze(
  ['membership', 'addon', 'data_interface', 'compute_pack']);
const DEFAULT_MAX_DISCOUNT_BPS = 1500;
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
    price: null, sellable: 0, destination: 'shop',
    bundleGranted: false, matrixSocial: 'OFF_RESERVED', ...extra };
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
function validateBundlePolicy(p = {}) {
  const errors = [];
  if (p.forcedBundle) errors.push('bundle_never_forced');
  if (p.itemsNotSoldIndividually)
    errors.push('every_item_must_be_individually_available');
  if (p.stackWithCoupon || p.stackWithLoyalty ||
      p.stackWithVerifiedDiscount)
    errors.push('bundle_discount_never_stacks');
  if (p.includeMatrixSocial)
    errors.push('matrix_social_off_reserved_never_bundled');
  let maxDiscountBps = DEFAULT_MAX_DISCOUNT_BPS;
  if (p.maxDiscountBps !== undefined) {
    if (!Number.isInteger(p.maxDiscountBps) ||
        p.maxDiscountBps < 0 || p.maxDiscountBps > 3000)
      errors.push('max_discount_bps_out_of_bounds');
    else maxDiscountBps = p.maxDiscountBps;
  }
  return { ok: errors.length === 0, errors, maxDiscountBps,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipBundle(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected', { field: bad });
  const pol = validateBundlePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('bundle_only_in_shop_never_market');
  if (!isId(input.userId) || !isId(input.bundleId))
    return stop('user_and_bundle_id_required');
  if (input.isAdmin) return stop('admin_superset_no_bundle_needed');
  if (input.banned) return stop('banned_account_resolve_appeal_first');
  if (input.inDebt) return stop('debt_resolve_billing_first');
  if (input.couponApplied || input.loyaltyApplied ||
      input.verifiedDiscountApplied)
    return stop('bundle_discount_never_stacks');
  const items = input.items;
  if (!Array.isArray(items) || items.length < 2)
    return stop('bundle_needs_at_least_two_items');
  const ids = items.map((i) => i && i.itemId);
  if (ids.some((id) => !isId(id)) ||
      new Set(ids).size !== ids.length)
    return stop('item_ids_must_be_unique');
  for (const i of items) {
    if (!ITEM_KINDS.includes(i.kind))
      return stop('unknown_item_kind', { itemId: i.itemId });
    if (!Number.isInteger(i.priceCents) || i.priceCents <= 0)
      return stop('item_price_must_be_positive_cents',
        { itemId: i.itemId });
    if (i.individuallyAvailable !== true)
      return stop('every_item_must_be_individually_available',
        { itemId: i.itemId });
    if (typeof i.currency !== 'string' ||
        !/^[A-Z]{3}$/.test(i.currency))
      return stop('item_currency_required', { itemId: i.itemId });
  }
  const currency = items[0].currency;
  if (items.some((i) => i.currency !== currency))
    return stop('all_items_same_currency');
  const memberships = items.filter((i) => i.kind === 'membership');
  if (memberships.length !== 1)
    return stop('exactly_one_membership_item');
  const m = memberships[0];
  if (!PAID_TIERS.includes(m.tier))
    return stop('free_tier_never_bundled');
  if (m.termKind !== undefined && m.termKind !== 'paid_new')
    return stop('trial_or_gift_term_never_bundled');
  const ends = items.map((i) => parseTime(i.endsAt));
  if (ends.some((t) => t === null))
    return stop('timezone_aware_ends_at_required');
  if (new Set(ends).size !== 1)
    return stop('bundle_items_must_be_co_term');
  const requestedAt = parseTime(input.requestedAt);
  if (requestedAt === null)
    return stop('timezone_aware_times_required');
  if (ends[0] <= requestedAt) return stop('bundle_term_already_ended');
  if (!Number.isInteger(input.discountBps) ||
      input.discountBps < 0 ||
      input.discountBps > pol.maxDiscountBps)
    return stop('discount_bps_out_of_bounds',
      { maxDiscountBps: pol.maxDiscountBps });
  const subtotalCents = items.reduce((s, i) => s + i.priceCents, 0);
  const discountCents =
    Math.floor(subtotalCents * input.discountBps / 10000);
  const totalCents = subtotalCents - discountCents;
  if (input.declaredSubtotalCents !== undefined &&
      input.declaredSubtotalCents !== subtotalCents)
    return stop('declared_subtotal_mismatch', { subtotalCents });
  if (input.declaredTotalCents !== undefined &&
      input.declaredTotalCents !== totalCents)
    return stop('declared_total_mismatch', { totalCents });
  // 部分退款分摊派生：占比向下取整，余数归会员件，和恒等于总价
  const allocations = items.map((i) => ({
    itemId: i.itemId, kind: i.kind,
    allocatedCents: Math.floor(totalCents * i.priceCents /
      subtotalCents),
  }));
  const remainder = totalCents -
    allocations.reduce((s, a) => s + a.allocatedCents, 0);
  allocations.find((a) => a.kind === 'membership')
    .allocatedCents += remainder;
  if (!input.explicitConsent ||
      input.consentTotalCents !== totalCents ||
      input.consentCurrency !== currency)
    return stop('explicit_consent_bound_to_total_and_currency',
      { totalCents, currency });
  if (input.autoRenew && !input.autoRenewConsent)
    return stop('auto_renew_needs_fresh_consent');
  if (!input.paymentConfirmed || !isId(input.orderId))
    return stop('payment_confirmed_and_order_id_required',
      { totalCents, currency });
  return { ok: true, decision: 'ready_to_grant_bundle', charge: 0,
    price: null, sellable: 0, destination: 'shop',
    bundleGranted: false, tier: m.tier, currency,
    subtotalCents, discountBps: input.discountBps, discountCents,
    totalCents, allocations, endsAt: m.endsAt,
    individuallyAvailable: true, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipBundle, validateBundlePolicy,
  ITEM_KINDS, DEFAULT_MAX_DISCOUNT_BPS };
