'use strict';
/** promo_rotation_check.js — 开发者市场唯一推广位轮换排期校验（纯逻辑）
 * 分工：promo_slot_check 管单个推广位投什么/排期窗口/冻结，
 * ad_placement_check 管广告只许出现在哪，ad_receive_check
 * 管接收方开关；本件专管「主界面上方只有一个推广位时，
 * 多个卖家怎样按时段轮换、排队且不超卖」。
 * 掌舵人定（2026-12-24 22:15-22:24）：广告只在开发者
 * 市场主界面上方、不能影响用户、保留平台好体验；用户
 * 可关接收开关；站外是分享功能。补问：只有一个上方
 * 位置，广告位收费方式可能要改变、不再是多位置挣钱
 * 方式。落法：唯一位置容量恒为 1，同一时刻至多展示
 * 一个推广；按宿主传入的时段长度（sliceMinutes，本件
 * 不写死分钟数）切时段，套餐位与加购位进同一条队列
 * 按入队先后轮流各占一个时段（round-robin），加购买
 * 的是多一个推广名额、不是插队优先，套餐位也不许
 * 饿死加购位；窗口内时段不够分时，排不上的明示排队
 * 等下一窗口，绝不超卖、绝不承诺同一时段给两家；
 * 同一产品只许一个轮换名额，不许拆多个名额刷屏；
 * 卖家名额受其套餐位/加购位数字上限（宿主配置传入，
 * 不写死档位数字）；展示必须明标「推广」、付费不买
 * 自然排名；接收开关关则轮到谁都不展示、自然产品
 * 照常。补定（22:36-22:37）：开发者不容易，不收广告
 * 费、广告费取消，收费模型=free_no_ad_fee，上架/自然
 * 展示/上方推广轮换都不收广告费，广告费/价格/费率/
 * 竞价字段一律拒绝；卖出才分成，卖出抽成10%、开发者90%
 * commission=0.10默认可配置，没卖不收。补定
 * （22:43）：展示比例按会员等级加权——入门基础份、
 * 中级更多、高级最多，权重可设置不写死（默认
 * 1/2/4，宿主/商店设置传入覆盖），入门权重恒>0
 * 不为零保公平，激发有能力开发者开更贵会员；
 * 权重只认会员等级，不收广告费买权重、卖家不能
 * 自设权重。普通档不能开店，不进轮换队列。
 * 判定只到 intent，不真排期不真展示不扣款。 */
const { COMMISSION, commissionTerms } = require('./market_logic.js');
const ALLOWED_PLACEMENT = 'dev_market_main_top';
const SLOT_CAPACITY = 1;
const PRICING_MODEL = 'free_no_ad_fee';
const SOURCES = Object.freeze(['tier', 'addon']);
const SELLER_TIERS = Object.freeze(['entry', 'medium', 'advanced']);
const DEFAULT_TIER_WEIGHTS = Object.freeze(
  { entry: 1, medium: 2, advanced: 4 });
const MAX_TIER_WEIGHT = 100;
/** 权重解析：默认 1/2/4 可配置覆盖；入门>0 且严格递增。 */
function resolveTierWeights(override) {
  if (override === undefined) return { ...DEFAULT_TIER_WEIGHTS };
  if (!override || typeof override !== 'object' ||
      Array.isArray(override)) return null;
  for (const k of Object.keys(override)) {
    if (!SELLER_TIERS.includes(k)) return null;
  }
  const w = { ...DEFAULT_TIER_WEIGHTS, ...override };
  for (const tier of SELLER_TIERS) {
    if (typeof w[tier] !== 'number' || !Number.isFinite(w[tier]) ||
        w[tier] <= 0 || w[tier] > MAX_TIER_WEIGHT) return null;
  }
  if (!(w.entry < w.medium && w.medium < w.advanced)) return null;
  return w;
}
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
const PRICE_FIELDS = ['amount', 'paymentMethod', 'price', 'rate',
  'bid', 'bidAmount', 'costPerClick', 'costPerDay', 'fee',
  'adFee', 'ad_fee', 'advertisingFee', 'advertising_fee',
  'promoFee', 'promo_fee', 'promotionFee', 'promotion_fee',
  'sponsoredFee', 'sponsored_fee', 'placementFee', 'slotFee'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, show: false,
    placement: ALLOWED_PLACEMENT, capacity: SLOT_CAPACITY,
    pricingModel: PRICING_MODEL, adFee: 0, charge: 0, price: null,
    commissionOnSaleOnly: true,
    commission: COMMISSION, sellable: 0, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function isCount(v) { return Number.isInteger(v) && v >= 0; }
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}
function iso(t) { return new Date(t).toISOString(); }
function findField(obj, fields) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (fields.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = findField(v, fields); if (hit) return hit;
    }
  }
  return null;
}
function rejectSensitive(input) {
  const cred = findField(input, CREDENTIAL_FIELDS);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const priced = findField(input, PRICE_FIELDS);
  if (priced) {
    return stop('ad_fee_fields_rejected_free_no_ad_fee',
      { field: priced });
  }
  return null;
}
/** 政策校验：唯一位轮换、不超卖、不插队、不收广告费。 */
function validatePromoRotationPolicy(p = {}) {
  const errors = [];
  if (p.placement !== undefined && p.placement !== ALLOWED_PLACEMENT) {
    errors.push('ads_only_dev_market_main_top');
  }
  if (p.multipleAdPlacements || p.adsOutsideDevMarket ||
      p.adsInProductFeed || p.adsPopup || p.adsFloating) {
    errors.push('single_placement_main_top_only');
  }
  if (p.capacity !== undefined && p.capacity !== SLOT_CAPACITY) {
    errors.push('single_slot_capacity_one');
  }
  if (p.oversell || p.sameSliceSoldTwice) {
    errors.push('never_oversell_single_slot');
  }
  if (p.addonJumpsQueue || p.tierStarvesAddon ||
      p.sellerMonopolizesRotation) {
    errors.push('tier_and_addon_same_queue_round_robin');
  }
  if (p.switchOffStillShows) {
    errors.push('receive_switch_off_hides_rotation');
  }
  if (p.unlabeledPromo) errors.push('promo_must_be_labeled_sponsored');
  if (p.paidOrganicRanking) {
    errors.push('paid_promo_never_buys_organic_ranking');
  }
  if ((p.chargingModel !== undefined &&
       p.chargingModel !== PRICING_MODEL) ||
      (p.pricingModel !== undefined &&
       p.pricingModel !== PRICING_MODEL)) {
    errors.push('free_no_ad_fee_only');
  }
  if (p.chargeAdFee || p.adFeeCharged || p.payForPromo ||
      p.paidPromoPriority) {
    errors.push('no_ad_fee_charged');
  }
  if (p.commissionBeforeSale || p.commissionOnPromoShow ||
      p.commissionWithoutSale) {
    errors.push('commission_only_on_sale');
  }
  if (p.price !== undefined && p.price !== null) {
    errors.push('price_null_pending_ruling');
  }
  const rate = p.commissionRate !== undefined
    ? p.commissionRate : p.commission;
  if (rate !== undefined && commissionTerms(rate) === null) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.displayShareIgnoresTier || p.equalDisplayShareAllTiers) {
    errors.push('display_share_weighted_by_tier');
  }
  if (p.entryWeightZero || p.entryTierZeroDisplay) {
    errors.push('entry_weight_never_zero');
  }
  if (p.tierWeightsHardcoded || p.tierWeightsNotConfigurable) {
    errors.push('tier_weights_configurable_not_hardcoded');
  }
  if (p.weightByAdFee || p.paidWeightBoost ||
      p.sellerSelfSetWeight) {
    errors.push('weight_by_membership_tier_only_no_ad_fee');
  }
  const tierWeights = resolveTierWeights(p.tierWeights);
  if (tierWeights === null) {
    errors.push('tier_weights_invalid_entry_positive_increasing');
  }
  const terms = commissionTerms(rate) || commissionTerms();
  return { ok: errors.length === 0, errors, ...terms,
    placement: ALLOWED_PLACEMENT, capacity: SLOT_CAPACITY,
    pricingModel: PRICING_MODEL, adFee: 0, charge: 0, price: null,
    tierWeights: tierWeights || { ...DEFAULT_TIER_WEIGHTS },
    tierWeightsConfigurable: true, entryWeightPositive: true,
    ...terms, sellable: 0 };
}
/** 入队校验：名额来源、卖家上限、同一产品只占一个名额。 */
function validateEntries(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return stop('rotation_entries_required');
  }
  const promoIds = new Set();
  const listingIds = new Set();
  const perSeller = new Map();
  for (const e of entries) {
    if (!e || typeof e !== 'object') return stop('entry_invalid');
    if (!isId(e.promoId)) return stop('promo_id_required');
    if (!isId(e.sellerId)) return stop('seller_required');
    if (!isId(e.listingId)) return stop('listing_required');
    if (promoIds.has(e.promoId)) {
      return stop('duplicate_promo_entry', { promoId: e.promoId });
    }
    promoIds.add(e.promoId);
    if (listingIds.has(e.listingId)) {
      return stop('one_rotation_entry_per_listing',
        { listingId: e.listingId });
    }
    listingIds.add(e.listingId);
    if (!SOURCES.includes(e.source)) {
      return stop('entry_source_tier_or_addon_only',
        { promoId: e.promoId, source: e.source || null });
    }
    if (e.sellerTier !== undefined) {
      if (e.sellerTier === 'free' || e.sellerTier === 'ordinary') {
        return stop('free_tier_cannot_open_shop',
          { promoId: e.promoId, sellerTier: e.sellerTier,
            goTo: 'shop', upgradeOrAddOn: 'upgrade_or_addon' });
      }
      if (!SELLER_TIERS.includes(e.sellerTier)) {
        return stop('seller_tier_unknown_fail_closed',
          { promoId: e.promoId, sellerTier: e.sellerTier || null });
      }
    }
    for (const f of ['weight', 'tierWeight', 'displayWeight',
      'weightBoost']) {
      if (e[f] !== undefined) {
        return stop('seller_cannot_self_set_weight',
          { promoId: e.promoId, field: f });
      }
    }
    if (e.sponsoredLabel !== true) {
      return stop('promo_must_be_labeled_sponsored',
        { promoId: e.promoId });
    }
    if (parseTime(e.queuedAt) === null) {
      return stop('queued_at_required', { promoId: e.promoId });
    }
    for (const f of ['availableFrom', 'availableUntil']) {
      if (e[f] !== undefined && parseTime(e[f]) === null) {
        return stop('availability_window_invalid',
          { promoId: e.promoId, field: f });
      }
    }
    if (e.availableFrom !== undefined &&
        e.availableUntil !== undefined &&
        parseTime(e.availableUntil) <= parseTime(e.availableFrom)) {
      return stop('availability_window_invalid', { promoId: e.promoId });
    }
    if (e.maxSlices !== undefined &&
        !(Number.isInteger(e.maxSlices) && e.maxSlices > 0)) {
      return stop('max_slices_invalid', { promoId: e.promoId });
    }
    // 卖家名额上限：套餐位/加购位数字宿主传入，不写死档位
    const capField = e.source === 'tier' ? 'baseAdSlots' : 'addOnAdSlots';
    if (e[capField] !== undefined && !isCount(e[capField])) {
      return stop('invalid_count', { field: capField });
    }
    const key = e.sellerId + '|' + e.source;
    const used = (perSeller.get(key) || 0) + 1;
    perSeller.set(key, used);
    if (e[capField] !== undefined && used > e[capField]) {
      return stop('seller_slot_entitlement_exceeded',
        { sellerId: e.sellerId, source: e.source, goTo: 'shop',
          upgradeOrAddOn: 'upgrade_or_addon', dataRetained: true });
    }
    if (e[capField] === 0) {
      return stop('seller_slot_entitlement_exceeded',
        { sellerId: e.sellerId, source: e.source, goTo: 'shop',
          upgradeOrAddOn: 'upgrade_or_addon', dataRetained: true });
    }
  }
  return null;
}
/** 生成轮换排期：唯一位按时段轮流，排不上明示排队不超卖。 */
function buildPromoRotation(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validatePromoRotationPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const terms = commissionTerms(input.commissionRate !== undefined
    ? input.commissionRate : pol.commissionRate);
  if (!terms) return stop('commission_rate_invalid_default_0_10_configurable');
  const placement = input.placement === undefined
    ? ALLOWED_PLACEMENT : input.placement;
  if (placement !== ALLOWED_PLACEMENT) {
    return stop('ads_only_dev_market_main_top', { placement });
  }
  if (input.marketOpen !== true) {
    return stop('market_not_open',
      { manager: 'platform_reserved', goTo: null });
  }
  const winStart = parseTime(input.windowStartsAt);
  const winEnd = parseTime(input.windowEndsAt);
  if (winStart === null || winEnd === null || winEnd <= winStart) {
    return stop('rotation_window_invalid');
  }
  const sliceMinutes = input.sliceMinutes;
  if (!Number.isInteger(sliceMinutes) || sliceMinutes <= 0 ||
      sliceMinutes > 1440) {
    return stop('slice_minutes_host_config_required');
  }
  const entryBad = validateEntries(input.entries);
  if (entryBad) return entryBad;
  const tierWeights = resolveTierWeights(input.tierWeights !== undefined
    ? input.tierWeights : (input.policy || {}).tierWeights);
  if (tierWeights === null) {
    return stop('tier_weights_invalid_entry_positive_increasing');
  }
  // 未声明等级按入门基础份（权重>0），声明了按等级加权
  const weightOf = (e) => tierWeights[e.sellerTier || 'entry'];
  // 同一条队列：入队先后为准 tie-break，加购不插队；
  // 展示份额按等级权重分配（赤字算法：shown/weight 最小者先）
  const queue = input.entries.slice().sort((a, b) =>
    (parseTime(a.queuedAt) - parseTime(b.queuedAt)) ||
    (a.promoId < b.promoId ? -1 : a.promoId > b.promoId ? 1 : 0));
  const sliceMs = sliceMinutes * 60000;
  const totalSlices = Math.ceil((winEnd - winStart) / sliceMs);
  const slices = [];
  const shownCount = new Map(queue.map((e) => [e.promoId, 0]));
  // 逐时段推进：可展示者中取 shown/weight 最小（份额最欠），
  // 同分按入队先后；全队都不可展示则该段空置（不硬塞、不超卖）
  for (let cursor = winStart; cursor < winEnd; cursor += sliceMs) {
    const sliceEnd = Math.min(cursor + sliceMs, winEnd);
    let picked = null;
    let pickedRatio = Infinity;
    for (const cand of queue) {
      const from = cand.availableFrom === undefined
        ? null : parseTime(cand.availableFrom);
      const until = cand.availableUntil === undefined
        ? null : parseTime(cand.availableUntil);
      const maxed = cand.maxSlices !== undefined &&
        shownCount.get(cand.promoId) >= cand.maxSlices;
      if (maxed || (from !== null && cursor < from) ||
          (until !== null && sliceEnd > until)) continue;
      const ratio = shownCount.get(cand.promoId) / weightOf(cand);
      if (ratio < pickedRatio) {
        picked = cand;
        pickedRatio = ratio;
      }
    }
    if (!picked) continue;
    slices.push({ promoId: picked.promoId, sellerId: picked.sellerId,
      listingId: picked.listingId, source: picked.source,
      sellerTier: picked.sellerTier || 'entry',
      weight: weightOf(picked),
      placement: ALLOWED_PLACEMENT, sponsoredLabel: true,
      startsAt: iso(cursor), endsAt: iso(sliceEnd),
      truncated: sliceEnd - cursor < sliceMs });
    shownCount.set(picked.promoId, shownCount.get(picked.promoId) + 1);
  }
  const queuedPromoIds = queue
    .filter((e) => shownCount.get(e.promoId) === 0)
    .map((e) => e.promoId);
  const displayShare = {};
  for (const e of queue) {
    displayShare[e.promoId] = {
      sellerTier: e.sellerTier || 'entry', weight: weightOf(e),
      slices: shownCount.get(e.promoId),
      share: slices.length === 0
        ? 0 : shownCount.get(e.promoId) / slices.length };
  }
  return { decision: 'rotation_scheduled', ok: true,
    placement: ALLOWED_PLACEMENT, capacity: SLOT_CAPACITY,
    sliceMinutes, totalSlices, scheduledSlices: slices.length,
    queueOrder: queue.map((e) => e.promoId),
    tierWeights, tierWeightsConfigurable: true,
    entryWeightPositive: tierWeights.entry > 0,
    displayShare,
    slices, queuedPromoIds,
    oversold: false, organicRankingAffected: false,
    pricingModel: PRICING_MODEL, adFee: 0, ...terms,
    manager: 'membership_group',
    status: 'intent_only_not_executed',
    charge: 0, price: null, sellable: 0 };
}
/** 某时刻展示判定：唯一位至多一家，开关关谁都不展示。 */
function checkPromoRotationDisplay(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validatePromoRotationPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const terms = commissionTerms(input.commissionRate !== undefined
    ? input.commissionRate : pol.commissionRate);
  if (!terms) return stop('commission_rate_invalid_default_0_10_configurable');
  const at = parseTime(input.at);
  if (at === null) return stop('display_time_required');
  const receiveAds = input.receiveAds === undefined
    ? true : input.receiveAds;
  if (typeof receiveAds !== 'boolean') {
    return stop('receive_ads_must_be_boolean');
  }
  const slices = Array.isArray(input.slices) ? input.slices : [];
  for (const s of slices) {
    if (!s || s.placement !== ALLOWED_PLACEMENT) {
      return stop('ads_only_dev_market_main_top',
        { placement: s ? s.placement || null : null });
    }
    if (parseTime(s.startsAt) === null ||
        parseTime(s.endsAt) === null ||
        parseTime(s.endsAt) <= parseTime(s.startsAt)) {
      return stop('slice_window_invalid',
        { promoId: s.promoId || null });
    }
  }
  // 任意两时段重叠即超卖（容量 1），不止当前时刻
  const sorted = slices.slice().sort((a, b) =>
    parseTime(a.startsAt) - parseTime(b.startsAt));
  for (let i = 1; i < sorted.length; i += 1) {
    if (parseTime(sorted[i].startsAt) <
        parseTime(sorted[i - 1].endsAt)) {
      return stop('rotation_oversold_overlapping_slices',
        { promoId: sorted[i].promoId || null,
          conflictsWith: sorted[i - 1].promoId || null });
    }
  }
  const current = sorted.find((s) =>
    parseTime(s.startsAt) <= at && at < parseTime(s.endsAt));
  const base = { ok: true, placement: ALLOWED_PLACEMENT,
    capacity: SLOT_CAPACITY, receiveAds,
    organicRankingAffected: false, organicUnaffected: true,
    pricingModel: PRICING_MODEL, adFee: 0, charge: 0, price: null,
    ...terms, sellable: 0 };
  if (!current) {
    return { ...base, decision: 'empty_slot', show: false,
      reason: 'no_promo_scheduled_at_this_time' };
  }
  if (!receiveAds) {
    return { ...base, decision: 'hide', show: false,
      promoId: current.promoId || null,
      reason: 'user_turned_off_product_ads' };
  }
  if (current.sponsoredLabel !== true) {
    return stop('promo_must_be_labeled_sponsored',
      { promoId: current.promoId || null });
  }
  return { ...base, decision: 'allow', show: true,
    promoId: current.promoId, sellerId: current.sellerId || null,
    listingId: current.listingId || null,
    source: current.source || null,
    sellerTier: current.sellerTier || null,
    weight: current.weight === undefined ? null : current.weight,
    sponsored: true,
    sponsoredLabel: true, startsAt: current.startsAt,
    endsAt: current.endsAt, intentOnly: true };
}
module.exports = { ALLOWED_PLACEMENT, SLOT_CAPACITY, PRICING_MODEL, SOURCES,
  SELLER_TIERS, DEFAULT_TIER_WEIGHTS, resolveTierWeights,
  validatePromoRotationPolicy, buildPromoRotation,
  checkPromoRotationDisplay };
