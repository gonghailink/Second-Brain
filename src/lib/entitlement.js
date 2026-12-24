'use strict';
/**
 * entitlement.js — 功能授权判定（会员面 can_use 纯逻辑）
 *
 * 现行口径（REGISTRY-TIER-MAP.md 2026-12-24 + 指挥官裁定同日）：
 *  - Registry 29 行：basic 6 行全员免费（basic_free）；advanced 23 行
 *    只认逐项 entitlement grant（advanced_entitlement），过期/撤销/未授
 *    一律 switch_off。会员档位本身不授予任何 advanced 行——四档管配额
 *    与购买/授权资格面，minTier 是可购买/可授权的最低档，不是自动开通。
 *  - 管理员 = 公共用户超集直通，唯一例外 matrix_social：开关面优先于
 *    管理员直通，OFF_RESERVED 全关含管理员（默认关、灰显占位），已有
 *    grant 休眠不删除、开关期不放行。宿主未显式传 switchState='on'
 *    时永远关；本件不负责开开关，开通闸不在本件。
 *  - minTier 建议待裁 18 行明标 minTierStatus='draft'，裁前不冒充定版；
 *    其余 11 行 'finalized'。草案行判定照常走 grant，但结果带标记，
 *    宿主不得把草案 minTier 当定版对外承诺。
 *  - 锁格下一步恒为商店（买会员/买单项授权），永不指向市场；
 *    OFF_RESERVED 不给购买动作（关着的功能不卖）。
 *  - price = null：定价/支付保留域，本件不写死金额、不发放授权、
 *    不扣款。发放与落库由宿主在校验通过后办，本件只判定。
 *  - 公共面不出现内部方法名。
 *
 * 纯逻辑零依赖（仅复用同目录 tier_charts 档位表防漂移）：不读 DOM、
 * 不联网、不存偏好、不改输入。宿主传入有效档位（到期降档由宿主先算，
 * 见 shop_logic membershipStatus）与 grant 清单，本件出判定。
 *
 * grant 形态（宿主落库后读出传入，三形皆可混用）：
 *  - 字符串 'feature_id'：无到期授权
 *  - 对象 { feature, expiresAt?, revoked? }：expiresAt 为 ISO 日期或时刻，
 *    日期形（含到期日当天有效）；坏日期 fail-closed 不放行
 *  - 映射 { feature_id: true | { expiresAt?, revoked? } }
 */

const { PRICE, TIERS } = require('./tier_charts.js');

// Registry 29 行（顺序照 REGISTRY-TIER-MAP 逐行表；分布 free6/entry8/medium15）
const FEATURES = Object.freeze([
  // basic 6：全员免费
  Object.freeze({ id: 'chart_basic', level: 'basic', minTier: 'free', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'brain_navigate', level: 'basic', minTier: 'free', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'document_creation', level: 'basic', minTier: 'free', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'design_creation', level: 'basic', minTier: 'free', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'image_creation', level: 'basic', minTier: 'free', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'dev_assistant', level: 'basic', minTier: 'free', minTierStatus: 'finalized' }),
  // advanced 23：只认逐项 grant
  Object.freeze({ id: 'matrix_social', level: 'advanced', minTier: 'medium', minTierStatus: 'finalized', column: 'matrix-social', reservedOff: true }),
  Object.freeze({ id: 'data_sale', level: 'advanced', minTier: 'medium', minTierStatus: 'draft', column: 'data-sale' }),
  Object.freeze({ id: 'byo_key_ai', level: 'advanced', minTier: 'entry', minTierStatus: 'draft' }),
  Object.freeze({ id: 'platform_compute', level: 'advanced', minTier: 'entry', minTierStatus: 'draft' }),
  Object.freeze({ id: 'advanced_charts', level: 'advanced', minTier: 'entry', minTierStatus: 'draft' }),
  Object.freeze({ id: 'storage_expanded', level: 'advanced', minTier: 'entry', minTierStatus: 'draft' }),
  Object.freeze({ id: 'virtual_shop', level: 'advanced', minTier: 'entry', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'virtual_ads', level: 'advanced', minTier: 'entry', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'iot_connect', level: 'advanced', minTier: 'entry', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'data_interface', level: 'advanced', minTier: 'medium', minTierStatus: 'finalized' }),
  Object.freeze({ id: 'task_center', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'document_creation_advanced', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'marketing_copy', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'business_assistant', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'design_creation_advanced', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'image_creation_advanced', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'ai_customer_service', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'content_review', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'dev_assistant_advanced', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'health_center', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'learning_center', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'finance_center', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),
  Object.freeze({ id: 'theme_skins', level: 'advanced', minTier: 'entry', minTierStatus: 'draft' }),
]);

const RESERVED_OFF_FEATURES = Object.freeze(
  FEATURES.filter((f) => f.reservedOff).map((f) => f.id),
);

function tierIndex(id) {
  const i = TIERS.findIndex((t) => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}

function featureById(id) {
  return FEATURES.find((f) => f.id === id) || null;
}

/** 解析时刻：日期形 YYYY-MM-DD 按当天 23:59:59.999Z（含到期日）；坏值返回 NaN。 */
function parseMoment(value, { endOfDay = false } = {}) {
  if (typeof value !== 'string' || value.length === 0) return NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const t = Date.parse(`${value}T00:00:00Z`);
    if (Number.isNaN(t)) return NaN;
    // 校验真实日期（2026-02-30 之类 Date.parse 会进位，须拒绝）
    if (new Date(t).toISOString().slice(0, 10) !== value) return NaN;
    return endOfDay ? t + 86399999 : t;
  }
  return Date.parse(value);
}

/**
 * 归一 grant 清单为 Map<featureId, {state}>，
 * state: active / expired / revoked / invalid。同功能多条取最有利一条
 * （任一 active 即 active；否则 revoked 优先于 expired 报错因）。
 * 未知功能名的 grant 忽略不放行（防脏数据冒充授权）。
 */
function normalizeGrants(grants, now) {
  const nowMs = now === undefined ? Date.now() : parseMoment(now);
  if (Number.isNaN(nowMs)) throw new RangeError(`invalid now: ${now}`);
  const rows = [];
  if (Array.isArray(grants)) {
    for (const g of grants) {
      if (typeof g === 'string') rows.push({ feature: g });
      else if (g && typeof g === 'object') rows.push(g);
    }
  } else if (grants && typeof grants === 'object') {
    for (const [feature, v] of Object.entries(grants)) {
      if (v === true) rows.push({ feature });
      else if (v && typeof v === 'object') rows.push({ feature, ...v });
      // false/null 视为无授权，不入表
    }
  } else if (grants !== undefined && grants !== null) {
    throw new TypeError('grants must be an array or an object map');
  }
  const rank = { active: 3, revoked: 2, expired: 1, invalid: 0 };
  const map = new Map();
  for (const row of rows) {
    if (!featureById(row.feature)) continue;
    let state;
    if (row.revoked === true) state = 'revoked';
    else if (row.expiresAt === undefined || row.expiresAt === null) state = 'active';
    else {
      const exp = parseMoment(row.expiresAt, { endOfDay: true });
      if (Number.isNaN(exp)) state = 'invalid';
      else state = nowMs <= exp ? 'active' : 'expired';
    }
    const prev = map.get(row.feature);
    if (!prev || rank[state] > rank[prev]) map.set(row.feature, state);
  }
  return map;
}

/** 当前有效的授权功能 id 列表（按 FEATURES 顺序，稳定输出）。 */
function activeGrants(grants, { now } = {}) {
  const map = normalizeGrants(grants, now);
  return FEATURES.filter((f) => map.get(f.id) === 'active').map((f) => f.id);
}

/**
 * 单项判定。顺序写死：未知行 → OFF_RESERVED → 管理员超集 → basic_free
 * → advanced grant → switch_off。档位只决定资格面（eligible），
 * 不直接放行 advanced 行。
 * 返回 { feature, canUse, reason, level, minTier, minTierStatus,
 *        eligible, action }；action='shop' 表示去商店买会员/单项授权，
 *        OFF_RESERVED 与已放行 action=null。
 */
function canUse(featureId, {
  tierId = 'free',
  isAdmin = false,
  grants = [],
  now,
  switchState = 'off_reserved',
} = {}) {
  const tierIdx = tierIndex(tierId); // 未知档位抛错，不静默降级
  const feature = featureById(featureId);
  if (!feature) {
    return Object.freeze({
      feature: featureId, canUse: false, reason: 'unknown_feature',
      level: null, minTier: null, minTierStatus: null, eligible: false, action: null,
    });
  }
  const eligible = isAdmin || tierIdx >= tierIndex(feature.minTier);
  const base = {
    feature: feature.id, level: feature.level,
    minTier: feature.minTier, minTierStatus: feature.minTierStatus, eligible,
  };
  // 开关面优先：OFF_RESERVED 全角色关，管理员与已有 grant 都不放行
  if (feature.reservedOff && switchState !== 'on') {
    return Object.freeze({ ...base, canUse: false, reason: 'off_reserved', action: null });
  }
  if (isAdmin) {
    return Object.freeze({ ...base, canUse: true, reason: 'admin_superset', action: null });
  }
  if (feature.level === 'basic') {
    return Object.freeze({ ...base, canUse: true, reason: 'basic_free', action: null });
  }
  const state = normalizeGrants(grants, now).get(feature.id);
  if (state === 'active') {
    return Object.freeze({ ...base, canUse: true, reason: 'advanced_entitlement', action: null });
  }
  const reason = state === 'expired' ? 'entitlement_expired'
    : state === 'revoked' ? 'entitlement_revoked'
      : !eligible ? 'tier_below_min_tier'
        : 'needs_entitlement';
  return Object.freeze({ ...base, canUse: false, reason, action: 'shop' });
}

/** 批查：保序返回逐项判定，重复 id 只判一次（首次位置）。 */
function canUseMany(featureIds, ctx = {}) {
  if (!Array.isArray(featureIds)) throw new TypeError('featureIds must be an array');
  const seen = new Set();
  const out = [];
  for (const id of featureIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(canUse(id, ctx));
  }
  return out;
}

/**
 * 某档位可购买/可授权的功能面（minTier <= 档位），含 basic。
 * 这是资格面不是开通面：advanced 行在此列出仍须 grant 才 canUse。
 * 草案行带 minTierStatus='draft'，宿主展示须明标。
 */
function eligibleFeatures(tierId) {
  const idx = tierIndex(tierId);
  return FEATURES.filter((f) => tierIndex(f.minTier) <= idx);
}

/**
 * 发放前校验（fail-closed，只校验不发放不落库）：
 * basic 无须发放；低于 minTier 拒绝；OFF_RESERVED 期拒绝新发
 * （存量 grant 休眠保留，开关打开后再议）；管理员无须发放。
 */
function validateGrantIntent(featureId, {
  tierId = 'free',
  isAdmin = false,
  switchState = 'off_reserved',
} = {}) {
  const tierIdx = tierIndex(tierId);
  const feature = featureById(featureId);
  if (!feature) return { ok: false, reason: 'unknown_feature' };
  if (feature.level === 'basic') return { ok: false, reason: 'basic_free_no_grant_needed' };
  if (feature.reservedOff && switchState !== 'on') {
    return { ok: false, reason: 'off_reserved_no_new_grant' };
  }
  if (isAdmin) return { ok: false, reason: 'admin_superset_no_grant_needed' };
  if (tierIdx < tierIndex(feature.minTier)) {
    return {
      ok: false, reason: 'tier_below_min_tier',
      minTier: feature.minTier, minTierStatus: feature.minTierStatus, action: 'shop',
    };
  }
  return {
    ok: true,
    intent: Object.freeze({
      action: 'grant_entitlement',
      feature: feature.id,
      minTier: feature.minTier,
      minTierStatus: feature.minTierStatus,
      price: PRICE, // 价格待定，发放定价不在本件
    }),
  };
}

/** 全量汇总：29 行逐项判定 + 计数（可用/锁定/保留关/草案行数）。 */
function summarizeEntitlements(ctx = {}) {
  const verdicts = FEATURES.map((f) => canUse(f.id, ctx));
  return Object.freeze({
    total: verdicts.length,
    usable: verdicts.filter((v) => v.canUse).length,
    locked: verdicts.filter((v) => !v.canUse && v.reason !== 'off_reserved').length,
    reservedOff: verdicts.filter((v) => v.reason === 'off_reserved').length,
    draftMinTier: FEATURES.filter((f) => f.minTierStatus === 'draft').length,
    verdicts: Object.freeze(verdicts),
  });
}

module.exports = {
  PRICE,
  FEATURES,
  RESERVED_OFF_FEATURES,
  featureById,
  activeGrants,
  canUse,
  canUseMany,
  eligibleFeatures,
  validateGrantIntent,
  summarizeEntitlements,
};
