'use strict';
/**
 * shop_logic.js — 商店逻辑（买会员专用，驾驶舱商店大类共用纯逻辑）
 *
 * 掌舵人定版（2026-12-24）：
 *  - 商店 = 买会员等级套餐的地方；市场 = 虚拟世界用户购物/开店/广告。两者分开，
 *    商店里不卖市场商品，市场里不卖会员，锁格解锁一律来商店。
 *  - 四档：普通 free 4M / 入门 entry 300M / 中级 medium 1G / 高级 advanced 10G，
 *    高档包含低档；数据图表显示数按等级（见 tier_charts.js，本件复用其档位表防漂移）。
 *  - price = null（价格待定）：定价金额与支付施工时点属保留域，本件不写死金额、
 *    不接支付、不产生扣款。价格未定或支付未开时，购买意图一律 fail-closed 拒绝，
 *    界面只显示「价格待定」占位，不得冒充可买。
 *  - 管理员 = 公共用户超集、全功能直通，不设会员购买（同界面同流程看商店，
 *    但无购买动作）；普通用户注册即免费档，免费档不是可购买商品。
 *  - 公共面不出现内部方法名。
 *
 * 纯逻辑零依赖（仅复用同目录 tier_charts 档位表）：不读 DOM、不联网、不存偏好、
 * 不碰支付通道。宿主拿到目录/校验结果后渲染；真支付开通后由宿主传入价格与开关，
 * 本件只做意图校验与报价计算，扣款永远不在本件。
 */

const { PRICE, TIERS, tierById } = require('./tier_charts.js');

// 商店与市场的边界（写死，防功能漂移混卖）
const SHOP = Object.freeze({
  id: 'shop',
  label: '商店',
  purpose: 'membership', // 只卖会员等级套餐
  sells: Object.freeze(['membership_tier']),
});

const MARKET = Object.freeze({
  id: 'market',
  label: '市场',
  purpose: 'virtual_world',
  zones: Object.freeze(['shopping', 'open_shop', 'advertising']), // 购物/开店/广告
  sells: Object.freeze(['virtual_goods', 'shopfront', 'ads']),
});

// 可选时长（月）。年付折算系数为可配置策略，默认 10/12（付十个月用一年），
// 金额本身仍 price=null，系数不等于定价。
const DURATIONS = Object.freeze([
  Object.freeze({ months: 1, label: '月付' }),
  Object.freeze({ months: 3, label: '季付' }),
  Object.freeze({ months: 6, label: '半年付' }),
  Object.freeze({ months: 12, label: '年付' }),
]);
const DEFAULT_ANNUAL_FACTOR = 10 / 12;

function tierIndex(id) {
  const i = TIERS.findIndex((t) => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}

/**
 * 商店目录：四档卡片状态。
 * 每卡：{ tier, state, purchasable, buyDisabledReason, price, chartCount, deepData }
 * state: current（当前档）/ upgrade（可升级目标）/ included（已被当前档包含的低档）
 * purchasable 仅当支付已开且价格已定且为升级目标且非管理员时为 true；
 * 默认（price=null、支付未开）全卡不可买，原因明标，不冒充可售。
 */
function shopCatalog(currentTierId, { isAdmin = false, paymentOpen = false, price = PRICE } = {}) {
  const cur = tierIndex(currentTierId);
  const priceReady = typeof price === 'number' && Number.isFinite(price) && price > 0;
  return TIERS.map((tier, i) => {
    const state = i === cur ? 'current' : i > cur ? 'upgrade' : 'included';
    let buyDisabledReason = null;
    if (isAdmin) buyDisabledReason = 'admin_superset';
    else if (tier.id === 'free') buyDisabledReason = 'free_tier';
    else if (state !== 'upgrade') buyDisabledReason = state === 'current' ? 'already_current' : 'already_included';
    else if (!priceReady) buyDisabledReason = 'price_pending';
    else if (!paymentOpen) buyDisabledReason = 'payment_not_open';
    return Object.freeze({
      tier,
      state,
      purchasable: buyDisabledReason === null,
      buyDisabledReason,
      price: priceReady ? price : null,
      chartCount: tier.chartCount,
      deepData: tier.deepData,
    });
  });
}

/**
 * 报价：月价由宿主传入（本件不写死）。price=null/非法返回 null（价格待定）。
 * 年付按 annualFactor 折算，其余时长按月数等比；结果保留两位小数。
 */
function quote(monthlyPrice, months, { annualFactor = DEFAULT_ANNUAL_FACTOR } = {}) {
  if (!DURATIONS.some((d) => d.months === months)) {
    throw new RangeError(`unknown duration months: ${months}`);
  }
  if (typeof monthlyPrice !== 'number' || !Number.isFinite(monthlyPrice) || monthlyPrice <= 0) {
    return null;
  }
  const factor = months === 12 ? annualFactor : 1;
  return Math.round(monthlyPrice * months * factor * 100) / 100;
}

/**
 * 购买意图校验（fail-closed）。只校验、不扣款、不开通。
 * 全过才返回 { ok:true, intent }；任一不过返回 { ok:false, reason }。
 * 价格未定或支付未开时永远不过——这是保留域闸，不是 bug。
 */
function validatePurchaseIntent({
  currentTierId,
  targetTierId,
  durationMonths,
  isAdmin = false,
  paymentOpen = false,
  monthlyPrice = PRICE,
} = {}) {
  let cur, tgt;
  try {
    cur = tierIndex(currentTierId);
    tgt = tierIndex(targetTierId);
  } catch {
    return { ok: false, reason: 'unknown_tier' };
  }
  if (isAdmin) return { ok: false, reason: 'admin_superset' };
  if (targetTierId === 'free') return { ok: false, reason: 'free_tier_not_purchasable' };
  if (tgt === cur) return { ok: false, reason: 'already_current' };
  if (tgt < cur) return { ok: false, reason: 'downgrade_not_sold_in_shop' };
  if (!DURATIONS.some((d) => d.months === durationMonths)) {
    return { ok: false, reason: 'unknown_duration' };
  }
  const amount = quote(monthlyPrice, durationMonths);
  if (amount === null) return { ok: false, reason: 'price_pending' };
  if (!paymentOpen) return { ok: false, reason: 'payment_not_open' };
  return {
    ok: true,
    intent: Object.freeze({
      action: 'buy_membership',
      venue: 'shop', // 买会员只在商店，永不去市场
      from: currentTierId,
      to: targetTierId,
      durationMonths,
      amount,
      // 高档包含低档：开通后权益为目标档全集
      entitlements: Object.freeze({
        storage: tierById(targetTierId).storage,
        chartCount: tierById(targetTierId).chartCount,
        deepData: tierById(targetTierId).deepData,
      }),
    }),
  };
}

/** 到期日：起始日 + 时长月数（月末自动夹到当月最后一天）。入参/出参 ISO 日期串。 */
function expiryDate(startISO, months) {
  if (!DURATIONS.some((d) => d.months === months)) {
    throw new RangeError(`unknown duration months: ${months}`);
  }
  const start = new Date(`${startISO}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) throw new RangeError(`invalid date: ${startISO}`);
  const y = start.getUTCFullYear();
  const m = start.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const day = Math.min(start.getUTCDate(), lastDay);
  return new Date(Date.UTC(y, m, day)).toISOString().slice(0, 10);
}

/**
 * 会员状态判定：active（未到期）/ grace_readonly（到期后宽限期内只读）/ expired。
 * graceDays 由宿主配置传入，本件不写死天数；默认 0 = 到期即 expired。
 */
function membershipStatus(expiryISO, todayISO, { graceDays = 0 } = {}) {
  const expiry = Date.parse(`${expiryISO}T00:00:00Z`);
  const today = Date.parse(`${todayISO}T00:00:00Z`);
  if (Number.isNaN(expiry) || Number.isNaN(today)) throw new RangeError('invalid date');
  if (today <= expiry) return 'active';
  const graceEnd = expiry + graceDays * 86400000;
  return today <= graceEnd ? 'grace_readonly' : 'expired';
}

/** 边界自检：某动作该去商店还是市场，防混卖。未知动作抛错不猜。 */
function venueFor(action) {
  if (action === 'buy_membership' || action === 'upgrade_tier' || action === 'renew_membership') {
    return 'shop';
  }
  if (action === 'buy_virtual_goods' || action === 'open_shop' || action === 'place_ad') {
    return 'market';
  }
  throw new RangeError(`unknown action: ${action}`);
}

module.exports = {
  PRICE,
  SHOP,
  MARKET,
  DURATIONS,
  DEFAULT_ANNUAL_FACTOR,
  shopCatalog,
  quote,
  validatePurchaseIntent,
  expiryDate,
  membershipStatus,
  venueFor,
};
