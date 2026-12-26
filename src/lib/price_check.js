'use strict';
/**
 * price_check.js — 会员定价表校验（商店定价闸，纯逻辑）
 *
 * 掌舵人定版（2026-12-23/24）：
 *  - 四档：普通 free / 入门 entry / 中级 medium / 高级 advanced，高档包含低档。
 *  - 暂定四档月价（2026-12-24 22:58 掌舵人暂定）：普通免费 / 入门 USD 15 /
 *    中级 USD 35 / 高级 USD 70。暂定价只是默认配置（status='provisional'），
 *    数值可配置不写死：宿主经 resolvePriceTable(overrides) 覆盖任意档/货币，
 *    本件只校验结构与可售闸。approved !== true 或支付未开永远不可售，
 *    price 恒 null（未开通售卖），不接支付、不产生扣款。
 *  - 商店 = 买会员的地方；价格未定/未批准/支付未开时界面只显示「价格待定」，
 *    锁格解锁去商店，不去市场。
 *  - 公共面不出现内部方法名。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长/报价口径防漂移）：
 * 不读 DOM、不联网、不存偏好、不碰支付通道。宿主将来传入经批准的价表，
 * 本件只校验结构与可售闸；定价本身不在本件。
 */

const { PRICE, TIERS } = require('./tier_charts.js');
const { DURATIONS, quote } = require('./shop_logic.js');

const PAID_TIER_IDS = Object.freeze(TIERS.filter((t) => t.id !== 'free').map((t) => t.id));

// 默认价表：暂定四档（免费/15/35/70 USD），可配置覆盖，不写死。
// free 恒 0（注册即免费档，不是可购买商品）；approved/effectiveAt 未定，
// 故默认不 ready、不可售——暂定价不等于已开通收费。
const DEFAULT_PRICE_TABLE = Object.freeze({
  version: 'provisional-2026-12-24',
  status: 'provisional',
  currency: 'USD',
  approved: false,
  effectiveAt: null,
  monthly: Object.freeze({ free: 0, entry: 15, medium: 35, advanced: 70 }),
});

/**
 * 配置化价表：以默认暂定表为底，宿主 overrides 覆盖顶层字段与 monthly
 * 逐档月价（未覆盖档保留默认）。返回冻结新表，不改默认表；
 * 覆盖值合法性仍由 validatePriceTable 判定，本函数不静默修正。
 */
function resolvePriceTable(overrides = {}) {
  const o = isPlainObject(overrides) ? overrides : {};
  const monthly = { ...DEFAULT_PRICE_TABLE.monthly, ...(isPlainObject(o.monthly) ? o.monthly : {}) };
  return Object.freeze({
    ...DEFAULT_PRICE_TABLE,
    ...o,
    monthly: Object.freeze(monthly),
  });
}

// 常见货币代码白名单（宿主可经 opts.currencies 扩；未知代码不静默放行）
const DEFAULT_CURRENCIES = Object.freeze(['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'HKD', 'SGD', 'AUD', 'CAD']);

function isPlainObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isValidAmount(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

// 金额最多两位小数（分位）；多于两位判错，不静默四舍五入改价
function hasCentPrecision(v) {
  return Math.abs(Math.round(v * 100) - v * 100) < 1e-9;
}

function isIsoDate(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(v)) return false;
  const d = new Date(v);
  return !Number.isNaN(d.getTime());
}

/**
 * 校验价表结构。返回 { ok, ready, errors, pending }：
 *  - ok：结构合法（字段/类型/单调/精度都对），待定价不算结构错；
 *  - ready：三付费档全定价 + 货币已定 + approved === true + 生效日已定，
 *    才算「可进入可售判定」；ready 不等于已开通售卖（支付闸另判）。
 *  - pending：仍待定的项（tier id / 'currency' / 'approved' / 'effectiveAt'），
 *    明标不冒充已定。
 */
function validatePriceTable(table = DEFAULT_PRICE_TABLE, { currencies = DEFAULT_CURRENCIES } = {}) {
  const errors = [];
  const pending = [];
  if (!isPlainObject(table)) {
    return Object.freeze({ ok: false, ready: false, errors: Object.freeze(['table_not_object']), pending: Object.freeze([]) });
  }
  const monthly = table.monthly;
  if (!isPlainObject(monthly)) {
    errors.push('monthly_not_object');
  } else {
    for (const key of Object.keys(monthly)) {
      if (!TIERS.some((t) => t.id === key)) errors.push(`unknown_tier:${key}`);
    }
    if (monthly.free !== undefined && monthly.free !== 0 && monthly.free !== null) {
      errors.push('free_must_be_zero');
    }
    let prev = 0;
    for (const id of PAID_TIER_IDS) {
      const v = monthly[id];
      if (v === null || v === undefined) { pending.push(id); continue; }
      if (!isValidAmount(v)) { errors.push(`invalid_amount:${id}`); continue; }
      if (!hasCentPrecision(v)) errors.push(`amount_precision:${id}`);
      // 高档包含低档：月价须沿档位序严格递增，配反/配平都判错
      if (prev > 0 && v <= prev) errors.push(`not_increasing:${id}`);
      prev = v;
    }
  }
  if (table.currency === null || table.currency === undefined) pending.push('currency');
  else if (typeof table.currency !== 'string' || !currencies.includes(table.currency)) {
    errors.push('unknown_currency');
  }
  if (table.approved !== true) pending.push('approved');
  if (table.effectiveAt === null || table.effectiveAt === undefined) pending.push('effectiveAt');
  else if (!isIsoDate(table.effectiveAt)) errors.push('invalid_effective_at');
  if (table.version !== null && table.version !== undefined &&
      (typeof table.version !== 'string' || table.version.trim() === '')) {
    errors.push('invalid_version');
  }
  const ok = errors.length === 0;
  return Object.freeze({
    ok,
    ready: ok && pending.length === 0,
    errors: Object.freeze(errors),
    pending: Object.freeze(pending),
  });
}

/** 单档月价：free 恒 0；付费档未定/非法返回 null（价格待定），未知档抛错。 */
function priceForTier(table, tierId) {
  if (!TIERS.some((t) => t.id === tierId)) throw new RangeError(`unknown tier: ${tierId}`);
  if (tierId === 'free') return 0;
  const v = isPlainObject(table) && isPlainObject(table.monthly) ? table.monthly[tierId] : null;
  return isValidAmount(v) && hasCentPrecision(v) ? v : null;
}

/**
 * 按价表报价（复用 shop_logic.quote 时长口径：月/季/半年/年，年付默认 10/12）。
 * 价未定返回 null；时长未知由 quote 抛 RangeError，不猜。
 */
function quoteFromTable(table, tierId, durationMonths, opts = {}) {
  const monthly = priceForTier(table, tierId);
  if (monthly === null || monthly === 0) return null;
  return quote(monthly, durationMonths, opts);
}

/** 展示文案：未定恒「价格待定」，已定带货币代码；不拼货币符号猜地区。 */
function formatPrice(table, tierId) {
  const monthly = priceForTier(table, tierId);
  if (monthly === 0) return '免费';
  if (monthly === null) return '价格待定';
  const cur = isPlainObject(table) && typeof table.currency === 'string' ? table.currency : null;
  return cur ? `${cur} ${monthly.toFixed(2)}/月` : '价格待定';
}

/**
 * 可售闸（fail-closed）：价表 ready + 支付已开，两闸全过才 sellable。
 * 任一不过明标原因；本闸过也不等于已开通——真开通仍须保留域施工令。
 */
function sellableGate(table = DEFAULT_PRICE_TABLE, { paymentOpen = false } = {}) {
  const verdict = validatePriceTable(table);
  const reasons = [];
  if (!verdict.ok) reasons.push('price_table_invalid');
  else if (!verdict.ready) reasons.push('price_pending');
  if (!paymentOpen) reasons.push('payment_not_open');
  return Object.freeze({
    sellable: reasons.length === 0,
    reasons: Object.freeze(reasons),
    pending: verdict.pending,
    action: 'shop', // 买会员去商店，永不指市场
    price: PRICE,
  });
}

/**
 * 价表变更检查：逐档比新旧月价。涨价明标（宿主须提前通知/老用户保护，
 * 本件只报不执行）；任一侧未定标 pending，不把待定当 0 算涨幅。
 */
function checkPriceChange(oldTable, newTable) {
  const changes = PAID_TIER_IDS.map((id) => {
    const from = priceForTier(oldTable, id);
    const to = priceForTier(newTable, id);
    let kind;
    if (from === null || to === null) kind = 'pending';
    else if (to > from) kind = 'increase';
    else if (to < from) kind = 'decrease';
    else kind = 'unchanged';
    return Object.freeze({ tier: id, from, to, kind });
  });
  return Object.freeze({
    changes: Object.freeze(changes),
    hasIncrease: changes.some((c) => c.kind === 'increase'),
    hasPending: changes.some((c) => c.kind === 'pending'),
    price: PRICE,
  });
}

module.exports = {
  PRICE,
  PAID_TIER_IDS,
  DEFAULT_PRICE_TABLE,
  resolvePriceTable,
  DEFAULT_CURRENCIES,
  DURATIONS,
  validatePriceTable,
  priceForTier,
  quoteFromTable,
  formatPrice,
  sellableGate,
  checkPriceChange,
};
