'use strict';
/** tax_check.js — 会员销售税务判定校验（纯逻辑）
 * 会员管理下一步：将来开通收费时，一笔会员费到底含不含
 * 税、税多少、谁缴。与 invoice（发票加总对版）/price
 * （价表）/regional_availability（国家开通）/settlement
 * （卖出结算）分工，专管「税的判定」这一面：
 * - 税率永不写死在本件：宿主按买家国家下发 rateBps +
 *   来源，缺税率 fail-closed，不许默认 0 税蒙混；
 * - 数字服务按买家所在地征税：所在地证据（账单国/IP
 *   国/支付国/SIM 国/银行国）须够数（草案默认 2 件，
 *   宿主可配置 1–3）且互相一致，冲突停下人工核；
 * - 企业跨境 + 税号格式对 + 已核验 = 反向征收（买家
 *   自缴，平台税额 0 且须明示）；同国企业不反向；
 *   消费者永不反向；
 * - 含税价/未税价两种口径都派生复算（分位、四舍五入），
 *   声明税额/总额对不上判错；0 税率须明示免税理由，
 *   不许悄悄 0；
 * - 消费者价面必须明示含税或另加税，藏税策略判错；
 * - 免费档恒 0 税；管理员超集不收会员费；税号只验
 *   格式不回显；去商店永不去市场。
 * 本件只判定意图：不联网不扣款不报税不落库，
 * price=null、sellable=0、charge=0，判定对版不等于
 * 已开通收费/已完成税务登记。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);

const DEFAULT_POLICY = Object.freeze({ minEvidence: 2 });
const BUYER_TYPES = ['consumer', 'business'];
const PRICE_MODES = ['exclusive', 'inclusive'];
const EVIDENCE_TYPES = ['billing_country', 'ip_country',
  'payment_country', 'sim_country', 'bank_country'];
// 税号国别前缀与 ISO 国家码不一致的已知例外（希腊 EL）。
const TAX_ID_PREFIX_EXCEPTIONS = Object.freeze({ GR: 'EL' });
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    taxCents: null, totalCents: null, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function isCountry(v) { return typeof v === 'string' && /^[A-Z]{2}$/.test(v); }
function isCents(v) { return Number.isInteger(v) && v >= 0 && v <= 100000000; }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = hasCredentialField(v); if (hit) return hit;
    }
  }
  return null;
}

function validateTaxPolicy(policy) {
  const p = { ...DEFAULT_POLICY };
  if (policy === undefined) return { ok: true, policy: p };
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
    return { ok: false, reason: 'invalid_policy' };
  }
  for (const k of Object.keys(policy)) {
    if (k === 'hideTax') {
      if (policy[k] === true) return { ok: false, reason: 'tax_must_be_disclosed' };
      continue;
    }
    if (!(k in DEFAULT_POLICY)) return { ok: false, reason: 'invalid_policy' };
    if (!Number.isInteger(policy[k])) return { ok: false, reason: 'invalid_policy' };
    p[k] = policy[k];
  }
  if (p.minEvidence < 1 || p.minEvidence > 3) {
    return { ok: false, reason: 'invalid_policy' };
  }
  return { ok: true, policy: p };
}

function taxIdFormatOk(taxId, buyerCountry) {
  if (typeof taxId !== 'string') return false;
  const compact = taxId.replace(/[\s-]/g, '').toUpperCase();
  if (!/^[A-Z]{2}[A-Z0-9]{4,15}$/.test(compact)) return false;
  const prefix = compact.slice(0, 2);
  const expected = TAX_ID_PREFIX_EXCEPTIONS[buyerCountry] || buyerCountry;
  return prefix === expected;
}

/** 判定一笔会员费的税务。input:
 * { userId, tier, isAdmin?, buyerType, buyerCountry,
 *   sellerCountry, amountCents, priceMode, rateBps?,
 *   rateSource?, zeroRated?, zeroRateReason?, taxId?,
 *   taxIdVerified?, evidence: [{type, country}],
 *   taxCollectionReady?, declaredTaxCents?,
 *   declaredTotalCents?, policy? }
 * amountCents: exclusive 时为未税额，inclusive 时为含税总额。 */
function checkTax(input) {
  if (!input || typeof input !== 'object') return stop('invalid_input');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.userId)) return stop('invalid_user');
  if (!TIER_IDS.includes(input.tier)) return stop('invalid_tier');
  if (!BUYER_TYPES.includes(input.buyerType)) return stop('invalid_buyer_type');
  if (!isCountry(input.buyerCountry) || !isCountry(input.sellerCountry)) {
    return stop('invalid_country');
  }
  if (!isCents(input.amountCents)) return stop('invalid_amount');
  if (!PRICE_MODES.includes(input.priceMode)) return stop('invalid_price_mode');
  const pol = validateTaxPolicy(input.policy);
  if (!pol.ok) return stop(pol.reason);
  const policy = pol.policy;

  if (input.isAdmin === true) {
    return stop('admin_superset_no_charge', { decision: 'not_applicable' });
  }
  if (input.tier === 'free') {
    if (input.amountCents !== 0) return stop('free_must_stay_free');
    return { decision: 'no_tax', ok: true, reason: 'free_tier_no_tax',
      charge: 0, price: null, sellable: 0, destination: 'shop',
      netCents: 0, taxCents: 0, totalCents: 0, reverseCharge: false };
  }
  if (input.amountCents === 0) return stop('paid_tier_amount_must_be_positive');

  // 所在地证据：够数、类型不重复、全部指向买家国家。
  if (!Array.isArray(input.evidence)) return stop('evidence_required');
  const seenTypes = new Set();
  for (const ev of input.evidence) {
    if (!ev || typeof ev !== 'object' || !EVIDENCE_TYPES.includes(ev.type)
      || !isCountry(ev.country)) return stop('invalid_evidence');
    if (seenTypes.has(ev.type)) return stop('duplicate_evidence_type');
    seenTypes.add(ev.type);
    if (ev.country !== input.buyerCountry) {
      return stop('evidence_conflict_needs_review',
        { decision: 'review_required' });
    }
  }
  if (seenTypes.size < policy.minEvidence) {
    return stop('insufficient_location_evidence',
      { evidenceCount: seenTypes.size, minEvidence: policy.minEvidence });
  }

  const crossBorder = input.buyerCountry !== input.sellerCountry;

  // 反向征收：仅企业跨境 + 税号格式对 + 已核验。
  if (input.buyerType === 'business' && crossBorder) {
    if (!taxIdFormatOk(input.taxId, input.buyerCountry)) {
      return stop('reverse_charge_needs_valid_tax_id');
    }
    if (input.taxIdVerified !== true) {
      return stop('reverse_charge_needs_verified_tax_id');
    }
    const netCents = input.amountCents;
    if (input.declaredTaxCents !== undefined && input.declaredTaxCents !== 0) {
      return stop('declared_tax_mismatch');
    }
    if (input.declaredTotalCents !== undefined
      && input.declaredTotalCents !== netCents) {
      return stop('declared_total_mismatch');
    }
    return { decision: 'reverse_charge', ok: true,
      reason: 'business_cross_border_reverse_charge',
      charge: 0, price: null, sellable: 0, destination: 'shop',
      netCents, taxCents: 0, totalCents: netCents,
      reverseCharge: true, reverseChargeNoteRequired: true,
      placeOfSupply: input.buyerCountry };
  }
  if (input.buyerType === 'consumer' && input.taxId !== undefined
    && input.reverseCharge === true) {
    return stop('consumer_never_reverse_charge');
  }

  // 平台代收税：税率宿主下发，缺失 fail-closed。
  if (input.taxCollectionReady !== true) {
    return stop('tax_collection_not_ready');
  }
  if (!Number.isInteger(input.rateBps) || input.rateBps < 0
    || input.rateBps > 4000) {
    return stop('rate_not_configured');
  }
  if (!isId(input.rateSource)) return stop('rate_source_required');
  if (input.rateBps === 0) {
    if (input.zeroRated !== true || !isId(input.zeroRateReason)) {
      return stop('zero_rate_needs_reason');
    }
  }

  let netCents; let taxCents; let totalCents;
  if (input.priceMode === 'exclusive') {
    netCents = input.amountCents;
    taxCents = Math.round(netCents * input.rateBps / 10000);
    totalCents = netCents + taxCents;
  } else {
    totalCents = input.amountCents;
    netCents = Math.round(totalCents * 10000 / (10000 + input.rateBps));
    taxCents = totalCents - netCents;
  }
  if (input.declaredTaxCents !== undefined
    && input.declaredTaxCents !== taxCents) {
    return stop('declared_tax_mismatch', { derivedTaxCents: taxCents });
  }
  if (input.declaredTotalCents !== undefined
    && input.declaredTotalCents !== totalCents) {
    return stop('declared_total_mismatch', { derivedTotalCents: totalCents });
  }
  return { decision: 'platform_collects_tax', ok: true,
    reason: 'tax_at_buyer_country_rate',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    netCents, taxCents, totalCents, reverseCharge: false,
    rateBps: input.rateBps, placeOfSupply: input.buyerCountry,
    // 消费者价面明示口径：含税价标含税，未税价标另加税。
    priceDisplayLabel: input.priceMode === 'inclusive'
      ? 'tax_included' : 'plus_tax' };
}

module.exports = { checkTax, validateTaxPolicy, taxIdFormatOk, DEFAULT_POLICY };
