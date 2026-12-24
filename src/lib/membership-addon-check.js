'use strict';
/** membership_addon_check.js — 会员加购包校验（纯逻辑，图纸行:会员系统）
 * 与 quota（配额够不够）/upgrade（升档）/checkout_preview
 * （报价单组装）/membership_credit（抵扣金）分工：本件专管
 * 「不升档、只在现档上加买一份容量」的资格判定——加存储、
 * 加万物智联设备位、加群位。
 * 铁律：
 *  - 加购包不是升档：档位不变、图表格数不变、开店/展示权重
 *    不变，矩阵社交 OFF_RESERVED 不因加购解锁；想解锁功能
 *    去商店升档，不许用加购包绕过档位门；
 *  - 免费档不卖加购包（先入门起，与开店入门起同口径草案），
 *    管理员超集不用加购，试用/赠送/管理员授予期不加购
 *    （防加购包比会员期活得久）；只认真付费会员期；
 *  - 加购包与会员期同寿（co-term）：到期时刻必须等于会员
 *    到期时刻，不单独续费、不单独自动扣款；会员到期/降档
 *    时加购包暂停、数据保留不删，回来随会员期再议；
 *  - 叠加有上限：每类包数上限草案可配置（宿主只许配
 *    1–50），已有+新购超上限直接停不静默截断；每包单位量
 *    宿主下发（不写死产品规格），总量派生复算，声明总量
 *    对不上判错并给派生值；
 *  - 须 paymentConfirmed + orderId（与 activation 同口径），
 *    同 orderId 幂等 already_added，同号换种类/数量判错；
 *    随会员续费须明示同意绑种类，不许静默跟着扣；
 *  - 去商店永不去市场，price=null、sellable=0、charge=0，
 *    本件只判定不开通不扣款；凭证字段递归拒绝只报字段名。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const ADDON_KINDS = ['storage_pack', 'iot_device_pack', 'group_pack'];
const MEMBERSHIP_SOURCES = ['paid', 'trial', 'gift', 'admin_grant'];
const DEFAULT_CAPS = { storage_pack: 10, iot_device_pack: 5,
  group_pack: 5 };
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer'];
const DAY = 86400000;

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
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    addonGranted: false, tierUnchanged: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function parseTs(v) {
  if (typeof v !== 'string' || !/[Tt ]\d{2}:\d{2}/.test(v)) return NaN;
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())) return NaN;
  return Date.parse(v);
}
function validateAddonPolicy(p = {}) {
  const errors = [];
  if (p.addonGrantsTierFeatures)
    errors.push('addon_never_grants_tier_features');
  if (p.addonUnlocksMatrix) errors.push('matrix_stays_off_reserved');
  if (p.sellToFreeTier) errors.push('addon_entry_tier_and_up_only');
  if (p.separateAutoRenew)
    errors.push('addon_co_term_no_separate_auto_renew');
  if (p.survivesMembershipEnd)
    errors.push('addon_suspends_at_membership_end_data_retained');
  if (p.unlimitedStacking) errors.push('addon_stacking_capped');
  const caps = { ...DEFAULT_CAPS };
  if (p.caps !== undefined) {
    if (!p.caps || typeof p.caps !== 'object' || Array.isArray(p.caps))
      errors.push('caps_must_be_object');
    else for (const [k, v] of Object.entries(p.caps)) {
      if (!ADDON_KINDS.includes(k)) errors.push('unknown_addon_kind_cap');
      else if (!Number.isInteger(v) || v < 1 || v > 50)
        errors.push('cap_out_of_bounds');
      else caps[k] = v;
    }
  }
  return { ok: errors.length === 0, errors, caps, charge: 0,
    price: null, sellable: 0 };
}
function checkMembershipAddon(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateAddonPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('addon_only_in_shop_never_market');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.currentTier)) return stop('unknown_tier');
  if (input.currentTier === 'free')
    return stop('free_tier_upgrade_first_no_addon');
  if (input.isAdmin) return stop('admin_superset_no_addon');
  if (!MEMBERSHIP_SOURCES.includes(input.membershipSource))
    return stop('unknown_membership_source');
  if (input.membershipSource !== 'paid')
    return stop('addon_paid_membership_only');
  if (!ADDON_KINDS.includes(input.addonKind))
    return stop('unknown_addon_kind');
  const qty = input.quantity;
  if (!Number.isInteger(qty) || qty < 1)
    return stop('quantity_must_be_positive_integer');
  const existing = input.existingQuantity === undefined
    ? 0 : input.existingQuantity;
  if (!Number.isInteger(existing) || existing < 0)
    return stop('existing_quantity_invalid');
  const cap = pol.caps[input.addonKind];
  if (existing + qty > cap)
    return stop('addon_cap_exceeded',
      { cap, existingQuantity: existing, quantity: qty });
  const unit = input.unitAmount;
  if (!Number.isInteger(unit) || unit < 1)
    return stop('unit_amount_host_supplied_positive_integer');
  const derivedTotal = (existing + qty) * unit;
  if (input.declaredTotalAmount !== undefined &&
      input.declaredTotalAmount !== derivedTotal)
    return stop('total_amount_mismatch',
      { derivedTotalAmount: derivedTotal });
  const requested = parseTs(input.requestedAt);
  const membershipEnd = parseTs(input.membershipExpiresAt);
  const addonEnd = parseTs(input.addonExpiresAt);
  if ([requested, membershipEnd, addonEnd].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (requested >= membershipEnd)
    return stop('membership_term_ended_renew_first');
  if (addonEnd !== membershipEnd)
    return stop('addon_must_be_co_term_with_membership');
  if (input.accountBanned) return stop('banned_account_use_appeal_first');
  if (input.chargebackOpen) return stop('open_chargeback_settle_first');
  const debt = input.outstandingDebtCents === undefined
    ? 0 : input.outstandingDebtCents;
  if (!Number.isInteger(debt) || debt < 0)
    return stop('debt_must_be_nonnegative_integer_cents');
  if (debt > 0) return stop('outstanding_debt_settle_first',
    { outstandingDebtCents: debt });
  if (input.paymentConfirmed !== true || !isId(input.orderId))
    return stop('payment_confirmation_and_order_required');
  const prev = input.previousAddon;
  if (prev && prev.orderId === input.orderId) {
    if (prev.addonKind !== input.addonKind || prev.quantity !== qty)
      return stop('order_id_reused_with_different_addon');
    return { ok: true, decision: 'already_added',
      orderId: input.orderId, addonKind: input.addonKind,
      quantity: qty, charge: 0, price: null, sellable: 0,
      destination: 'shop', addonGranted: false, tierUnchanged: true,
      matrixSocial: 'OFF_RESERVED' };
  }
  let renewWithMembership = false;
  if (input.renewWithMembership !== undefined) {
    if (typeof input.renewWithMembership !== 'boolean')
      return stop('renew_with_membership_must_be_boolean');
    renewWithMembership = input.renewWithMembership;
  }
  if (renewWithMembership) {
    const consentAt = parseTs(input.renewConsentAt);
    if (Number.isNaN(consentAt) || consentAt > requested)
      return stop('addon_renewal_consent_required');
    if (input.renewConsentKind !== input.addonKind)
      return stop('addon_renewal_consent_kind_mismatch');
  }
  const remainingDays = Math.floor((membershipEnd - requested) / DAY);
  return { ok: true, decision: 'ready_to_add_addon',
    userId: input.userId, currentTier: input.currentTier,
    addonKind: input.addonKind, quantity: qty,
    existingQuantity: existing, totalQuantity: existing + qty, cap,
    unitAmount: unit, totalAmount: derivedTotal,
    orderId: input.orderId, remainingDays,
    addonExpiresAt: input.addonExpiresAt, renewWithMembership,
    onMembershipEnd: 'suspend_data_retained',
    chartsUnchanged: true, shopRightsUnchanged: true,
    note: '判定只放行加购包，开通归宿主；加购不升档不解锁功能，支付开通保留域',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    addonGranted: false, tierUnchanged: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipAddon, validateAddonPolicy,
  ADDON_KINDS, DEFAULT_CAPS };
