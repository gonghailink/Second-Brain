'use strict';
/** membership_plan_comparison_check.js — 会员套餐对比展示校验
 * （纯逻辑，图纸行:会员系统）
 * 与 price（暂定价本身）/checkout_preview（单笔结账预览）/
 * onboarding（开通后引导）分工：本件专管「四档套餐摆出来
 * 对比给用户看时有没有藏着掖着」，防藏免费档或低价档、
 * 预选最高档诱导误购、假折扣、拿未开通功能当卖点。
 * 铁律：
 *  - 四档全展示且顺序固定 free→entry→medium→advanced，
 *    藏免费档/藏低价档/乱序冒充推荐全停；
 *  - 每档容量/图表数/深数据由 tier_charts 派生，声明对
 *    不上即停并回派生值，不许把低档写小、高档写大；
 *  - 价格宿主供给：免费恒 0，付费价要么全不展示（未开
 *    通售卖），要么三档全展示带币种与暂定标记；只展示
 *    贵的藏便宜的、假折扣（划线价不高于现价）全停；
 *  - 升/降/当前方向由当前档位派生，声明方向对不上即停；
 *    管理员超集同路看对比但不需购买；
 *  - 矩阵社交 OFF_RESERVED 永不列入任一档已含功能；
 *  - 入口商店/个人中心，永不去市场；本件只判定不真售
 *    卖：charge=0、price=null、sellable=0；凭证字段递归
 *    拒绝只报字段名不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const VENUES = Object.freeze(['shop', 'personal_center']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer'];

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
    price: null, sellable: 0, purchaseRequired: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function derivedRows(currentTier) {
  const cur = TIER_IDS.indexOf(currentTier);
  return TIERS.map((t, i) => ({
    tier: t.id, storage: t.storage,
    chartCount: t.chartCount, deepData: t.deepData,
    direction: i === cur ? 'current'
      : i > cur ? 'upgrade' : 'downgrade',
    matrixSocialIncluded: false,
  }));
}
function validateComparisonPolicy(p = {}) {
  const errors = [];
  if (p.hideFreeTier || p.hideCheaperTier)
    errors.push('all_tiers_always_shown');
  if (p.preselectHighestTier || p.preselectAnyPaidTier)
    errors.push('no_paid_tier_preselected');
  if (p.fakeDiscount) errors.push('no_fake_discount');
  if (p.claimMatrixSocialIncluded)
    errors.push('matrix_social_off_reserved_never_a_feature');
  if (p.hideAutoRenewTerms)
    errors.push('auto_renew_terms_always_visible');
  return { ok: errors.length === 0, errors, charge: 0,
    price: null, sellable: 0 };
}
function checkMembershipPlanComparison(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected',
    { field: bad });
  const pol = validateComparisonPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy',
    { errors: pol.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('comparison_only_in_shop_or_personal_center');
  if (!isId(input.userId))
    return stop('user_id_required');
  if (!TIER_IDS.includes(input.currentTier))
    return stop('unknown_current_tier');
  if (JSON.stringify(input.displayedTiers) !==
      JSON.stringify(TIER_IDS))
    return stop('all_four_tiers_shown_in_order',
      { derivedDisplayedTiers: [...TIER_IDS] });
  const rows = derivedRows(input.currentTier);
  if (input.declaredRows !== undefined) {
    if (!Array.isArray(input.declaredRows) ||
        input.declaredRows.length !== rows.length)
      return stop('declared_rows_must_cover_all_tiers',
        { derivedRows: rows });
    for (let i = 0; i < rows.length; i++) {
      const d = input.declaredRows[i] || {};
      const r = rows[i];
      if (d.tier !== r.tier || d.storage !== r.storage ||
          d.chartCount !== r.chartCount ||
          d.deepData !== r.deepData ||
          d.direction !== r.direction ||
          d.matrixSocialIncluded === true)
        return stop('declared_row_must_match_derived',
          { derivedRows: rows });
    }
  }
  // 价格：全不展示，或三付费档全展示（免费恒 0）
  let pricesShown = false;
  let cheapestPaidTier = null;
  if (input.displayedPrices !== undefined &&
      input.displayedPrices !== null) {
    const dp = input.displayedPrices;
    if (typeof dp !== 'object' || Array.isArray(dp))
      return stop('displayed_prices_must_be_object');
    if (dp.free !== undefined && dp.free !== 0)
      return stop('free_tier_always_zero');
    const paid = TIER_IDS.slice(1);
    const shown = paid.filter((t) => dp[t] !== undefined &&
      dp[t] !== null);
    if (shown.length > 0 && shown.length < paid.length)
      return stop('paid_prices_shown_all_or_none',
        { shownTiers: shown });
    if (shown.length === paid.length) {
      pricesShown = true;
      if (!isId(input.currency))
        return stop('currency_required_with_prices');
      if (input.pricesProvisional !== true &&
          input.pricesFinal !== true)
        return stop('prices_must_be_labelled_provisional_or_final');
      for (const t of paid) {
        if (!Number.isInteger(dp[t]) || dp[t] <= 0)
          return stop('paid_price_must_be_positive_integer_cents',
            { tier: t });
      }
      cheapestPaidTier = paid.reduce((a, b) =>
        dp[a] <= dp[b] ? a : b);
      if (input.declaredCheapestPaidTier !== undefined &&
          input.declaredCheapestPaidTier !== cheapestPaidTier)
        return stop('declared_cheapest_must_match_derived',
          { derivedCheapestPaidTier: cheapestPaidTier });
      if (input.strikethroughPrices !== undefined) {
        const sp = input.strikethroughPrices;
        if (!sp || typeof sp !== 'object' ||
            Array.isArray(sp))
          return stop('strikethrough_prices_must_be_object');
        for (const t of paid) {
          if (sp[t] !== undefined &&
              (!Number.isInteger(sp[t]) || sp[t] <= dp[t]))
            return stop('strikethrough_must_exceed_price',
              { tier: t });
        }
      }
    }
  }
  const isAdmin = input.isAdmin === true;
  return { ok: true,
    decision: isAdmin
      ? 'admin_superset_no_purchase_needed'
      : 'comparison_shown',
    userId: input.userId, currentTier: input.currentTier,
    isAdmin, rows, displayedTiers: [...TIER_IDS],
    pricesShown, cheapestPaidTier,
    currency: pricesShown ? input.currency : null,
    pricesProvisional: pricesShown
      ? input.pricesProvisional === true : false,
    purchaseRequired: false,
    venue: input.venue || 'shop',
    charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipPlanComparison,
  validateComparisonPolicy, derivedRows };
