'use strict';
/** terms_consent_check.js — 会员条款版本同意判定（纯逻辑）
 * 会员管理下一步：开通/续费前，用户同意的是哪一版条款、重大
 * 变更要不要重新同意。与 notice（通知到没到）/price_change
 * （涨价通知）分工，本件专管同意记录本身。铁律：预勾选不算
 * 同意、捆绑营销同意不算、重大变更（价/支付/数据/开关/结算）
 * 须明示重新同意才可开通或续费、非重大变更只通知不拦基础
 * 功能、撤回同意不删数据不没收已付期（到期回免费、数据保留）、
 * 同意记录须带版本/时刻/语言且不回溯、免费基础功能不因未
 * 同意付费条款被锁。price=null、charge=0、sellable=0，去商店
 * 永不去市场；只判定不落库不真开通。数值均为宿主可配置草案。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const MATERIAL = Object.freeze(['price', 'payment', 'data_use',
  'switches', 'settlement', 'auto_renew']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'password', 'secret',
  'token', 'cardNumber', 'cvv', 'iban', 'authorization', 'bearer'];
function findCredential(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const hit = findCredential(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0, price: null,
    sellable: 0, destination: 'shop', activated: false,
    basicFeaturesLocked: false, dataDeleted: false, ...extra };
}
function validateTermsPolicy(p = {}) {
  const errors = [];
  if (p.precheckedConsent) errors.push('prechecked_never_consent');
  if (p.bundledMarketing) errors.push('bundled_consent_never_valid');
  if (p.materialWithoutReconsent) errors.push('material_change_needs_reconsent');
  if (p.lockBasicOnRefusal) errors.push('basic_features_never_locked');
  if (p.deleteDataOnWithdraw) errors.push('withdraw_never_deletes_data');
  const grace = p.reconsentGraceDays === undefined ? 30 : p.reconsentGraceDays;
  if (!Number.isInteger(grace) || grace < 0 || grace > 90)
    errors.push('reconsent_grace_out_of_bounds');
  return { ok: errors.length === 0, errors, reconsentGraceDays: grace,
    charge: 0, price: null, sellable: 0 };
}
function checkTermsConsent(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateTermsPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  if (!input.currentVersion || typeof input.currentVersion !== 'string')
    return stop('current_version_required');
  const changes = input.changedCategories || [];
  if (!Array.isArray(changes)) return stop('changed_categories_must_be_array');
  const unknown = changes.filter((c) => !MATERIAL.includes(c) &&
    c !== 'wording' && c !== 'contact');
  if (unknown.length) return stop('unknown_change_category', { unknown });
  const material = changes.filter((c) => MATERIAL.includes(c));
  const consent = input.consent || null;
  if (input.withdrawn) {
    return { ok: true, decision: 'withdrawn_recorded', tier: input.tier,
      paidPeriodHonoured: true, afterExpiryTier: 'free',
      basicFeaturesLocked: false, dataRetained: true, dataDeleted: false,
      charge: 0, price: null, sellable: 0, destination: 'shop',
      activated: false, note: '撤回只停未来付费，已付期与数据不动' };
  }
  if (!consent) {
    if (input.tier === 'free' && material.length === 0)
      return { ok: true, decision: 'free_basic_allowed', tier: 'free',
        reconsentRequired: false, basicFeaturesLocked: false,
        charge: 0, price: null, sellable: 0, destination: 'shop',
        activated: false };
    return stop('consent_required', { materialChanges: material,
      reconsentRequired: true });
  }
  if (consent.prechecked) return stop('prechecked_never_consent');
  if (consent.bundledMarketing) return stop('bundled_consent_never_valid');
  if (!consent.explicit) return stop('explicit_consent_required');
  if (!consent.version || !consent.acceptedAt || !consent.locale)
    return stop('consent_record_incomplete');
  const accepted = Date.parse(consent.acceptedAt);
  if (!Number.isFinite(accepted)) return stop('consent_time_invalid');
  if (input.now && accepted > Date.parse(input.now))
    return stop('consent_time_in_future');
  if (consent.version !== input.currentVersion) {
    if (material.length === 0)
      return { ok: true, decision: 'notice_only_non_material',
        tier: input.tier, consentedVersion: consent.version,
        currentVersion: input.currentVersion, reconsentRequired: false,
        basicFeaturesLocked: false, charge: 0, price: null, sellable: 0,
        destination: 'shop', activated: false };
    const days = input.daysSinceMaterialNotice;
    if (Number.isFinite(days) && days >= 0 &&
        days <= pol.reconsentGraceDays && input.existingPaidPeriod)
      return { ok: true, decision: 'grace_existing_period_only',
        tier: input.tier, materialChanges: material,
        reconsentRequired: true, reconsentGraceDays: pol.reconsentGraceDays,
        newPurchaseAllowed: false, renewalAllowed: false,
        basicFeaturesLocked: false, dataRetained: true,
        charge: 0, price: null, sellable: 0, destination: 'shop',
        activated: false };
    return stop('material_reconsent_required', { materialChanges: material,
      consentedVersion: consent.version,
      currentVersion: input.currentVersion, reconsentRequired: true });
  }
  return { ok: true, decision: 'consent_current', tier: input.tier,
    version: consent.version, locale: consent.locale,
    reconsentRequired: false, basicFeaturesLocked: false,
    charge: 0, price: null, sellable: 0, destination: 'shop',
    activated: false, note: '同意判定通过，开通仍须支付确认另闸' };
}
module.exports = { checkTermsConsent, validateTermsPolicy, MATERIAL };
