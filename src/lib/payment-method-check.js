'use strict';
/** payment_method_check.js — 会员支付方式登记校验（纯逻辑）
 * 会员管理下一步：续费能不能扣、扣哪张、卡快到期了没有。
 * 与 dunning（扣款失败催收）/renew（续费意图）/invoice
 * （发票）分工，专管「支付方式册」：只登记脱敏元数据
 * （种类/品牌/末四位/到期年月/状态），卡号/CVV/IBAN 等
 * 原始凭证字段递归拒绝、只报字段名不回显；付费档自动
 * 续费须恰有一张默认且在续费日仍有效；过期/吊销/待验证
 * 不许当默认；到期临近进 warnings 提醒换卡；免费档不收
 * 钱、不许开自动续费。去商店永不去市场。本件只判定登记
 * 意图：不联网不落库不扣款，price=null、sellable=0、
 * charge=0。支付开通时点保留域，未接线不冒充已开通。 */
const { TIERS } = require('./tier_charts.js');

const TIER_IDS = Object.freeze(TIERS.map((t) => t.id));
const KINDS = Object.freeze(['card', 'wallet', 'bank_debit']);
const STATUSES = Object.freeze(['active', 'expired', 'revoked',
  'pending_verification']);
const CREDENTIAL_FIELDS = ['cardNumber', 'card_number', 'pan', 'cvv',
  'cvc', 'iban', 'accountNumber', 'account_number', 'routingNumber',
  'secret', 'token', 'password', 'apiKey', 'api_key', 'authorization',
  'bearer', 'fullCard', 'expiryCode'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, warnings: [],
    charge: 0, price: null, sellable: 0, ...extra };
}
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
function isShortId(v) {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
}
/** 到期月末时刻（UTC）：卡在到期月整月有效。 */
function expiryEndMs(expYear, expMonth) {
  return Date.UTC(expYear, expMonth, 1) - 1;
}

/** 宿主策略：张数上限/到期提醒窗可配置有界，坏表 fail-closed。 */
function validatePaymentMethodPolicy(policy = {}) {
  const errors = [];
  const maxMethods = policy.maxMethods ?? 5;
  const expiryWarnDays = policy.expiryWarnDays ?? 30;
  if (!Number.isInteger(maxMethods) || maxMethods < 1
    || maxMethods > 10) errors.push('bad_max_methods');
  if (!Number.isInteger(expiryWarnDays) || expiryWarnDays < 1
    || expiryWarnDays > 90) errors.push('bad_expiry_warn_days');
  if (policy.allowExpiredDefault === true) {
    errors.push('expired_default_forbidden');
  }
  if (policy.storeRawCard === true) errors.push('raw_card_forbidden');
  if (policy.chargeAtMarket === true) errors.push('market_not_shop');
  if (policy.price !== undefined && policy.price !== null) {
    errors.push('price_must_null');
  }
  return { ok: errors.length === 0, errors, maxMethods,
    expiryWarnDays,
    requireBackupForAutoRenew:
      policy.requireBackupForAutoRenew === true,
    price: null, sellable: 0, charge: 0 };
}

/** 支付方式册判定：默认/到期/备用派生复算，声明不许自己说了算。 */
function checkPaymentMethods(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field', { field: cred });
  const pol = validatePaymentMethodPolicy(input.policy || {});
  if (!pol.ok) return stop('bad_policy', { errors: pol.errors });
  if (!TIER_IDS.includes(input.tier)) return stop('bad_tier');
  if (input.chargeNow === true) return stop('charge_not_wired');
  const now = Date.parse(input.now || '');
  if (!Number.isFinite(now)) return stop('bad_now');
  const methods = input.methods ?? [];
  if (!Array.isArray(methods)) return stop('bad_methods');
  if (methods.length > pol.maxMethods) return stop('too_many_methods');
  const autoRenew = input.autoRenew === true;
  if (input.tier === 'free' && autoRenew) {
    return stop('free_no_autorenew');
  }
  const seenIds = new Set(); const seenPrints = new Set();
  const warnings = []; let activeCount = 0; let defaultMethod = null;
  for (const m of methods) {
    if (!m || typeof m !== 'object') return stop('bad_method');
    if (!isShortId(m.id)) return stop('bad_method_id');
    if (seenIds.has(m.id)) return stop('duplicate_method_id');
    seenIds.add(m.id);
    if (!KINDS.includes(m.kind)) return stop('bad_kind');
    if (!STATUSES.includes(m.status)) return stop('bad_status');
    if (m.kind === 'card') {
      if (typeof m.brand !== 'string' || !m.brand.trim()
        || m.brand.length > 32) return stop('brand_required');
      if (!/^\d{4}$/.test(m.last4 || '')) return stop('bad_last4');
      if (!Number.isInteger(m.expMonth) || m.expMonth < 1
        || m.expMonth > 12) return stop('bad_exp_month');
      if (!Number.isInteger(m.expYear) || m.expYear < 2020
        || m.expYear > 2099) return stop('bad_exp_year');
      const print = `${m.kind}:${m.brand}:${m.last4}:`
        + `${m.expYear}-${m.expMonth}`;
      if (seenPrints.has(print)) return stop('duplicate_method');
      seenPrints.add(print);
      const end = expiryEndMs(m.expYear, m.expMonth);
      if (m.status === 'active' && end < now) {
        return stop('active_but_expired', { id: m.id });
      }
      if (m.status === 'active'
        && end - now <= pol.expiryWarnDays * 86400000) {
        warnings.push(`expiring_soon:${m.id}`);
      }
    } else if (m.last4 !== undefined && !/^\d{4}$/.test(m.last4)) {
      return stop('bad_last4');
    }
    if (m.status === 'active') activeCount++;
    if (m.isDefault === true) {
      if (defaultMethod) return stop('multiple_defaults');
      if (m.status !== 'active') {
        return stop('default_not_active', { id: m.id });
      }
      defaultMethod = m;
    }
  }
  if (input.declaredActiveCount !== undefined
    && input.declaredActiveCount !== activeCount) {
    return stop('declared_active_mismatch', { activeCount });
  }
  if (input.tier !== 'free' && autoRenew) {
    if (!defaultMethod) return stop('default_required');
    const renewal = Date.parse(input.nextRenewalAt || '');
    if (!Number.isFinite(renewal)) return stop('bad_next_renewal');
    if (renewal < now) return stop('renewal_in_past');
    if (defaultMethod.kind === 'card'
      && expiryEndMs(defaultMethod.expYear, defaultMethod.expMonth)
        < renewal) {
      return stop('default_expires_before_renewal',
        { id: defaultMethod.id });
    }
    if (pol.requireBackupForAutoRenew && activeCount < 2) {
      warnings.push('no_backup_method');
    }
  }
  const decision = warnings.length ? 'warn' : 'ready';
  return { decision, ok: true, tier: input.tier, autoRenew,
    methodCount: methods.length, activeCount,
    defaultId: defaultMethod ? defaultMethod.id : null,
    warnings, charge: 0, price: null, sellable: 0 };
}

module.exports = { validatePaymentMethodPolicy, checkPaymentMethods,
  KINDS, STATUSES };
