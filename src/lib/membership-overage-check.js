'use strict';
/** membership_overage_check.js — 会员超额用量校验（纯逻辑，图纸行:会员系统）
 * 与 quota（配额够不够）/addon（加买容量包）/upgrade（升档）/
 * checkout_preview（报价单）分工：本件专管「用量超过档位配额
 * 之后怎么办」——超额不是默许平台按量开扣的空白支票。
 * 铁律：
 *  - 永不静默按量扣款：超额计费须用户事前明示同意绑种类与
 *    上限（cap），无同意/超上限一律停在硬闸（只读/暂停新增），
 *    数据保留不删，去商店升档或加购，不去市场；
 *  - 免费档永不超额计费（免费不收钱定版），管理员超集不计费，
 *    试用/赠送/管理员授予期不计费，只认真付费会员期；
 *  - 超额量派生复算：overage = max(0, used - quota - addonAllowance)，
 *    声明超额量/金额对不上判错并给派生值，不静默改；
 *    单价宿主下发不写死，金额 = 超额量 × 单价（分位整数）；
 *  - 预警先行：用量达草案默认 80%/100% 须已发预警才许计费
 *    （宿主可配置 50–99 的首警线），没预警过的超额不许事后追扣；
 *  - 估算≠定账：周期中只许估算展示，周期结束才予定账，
 *    定账后争议窗内（草案默认 14 天、宿主可配置 1–90）可申诉，
 *    争议中暂停收取该笔；同周期同种类定账幂等；
 *  - 超额不解锁功能：档位/图表/开店权重不变，矩阵社交
 *    OFF_RESERVED 不因超额付费解锁；
 *  - price=null、sellable=0、charge=0，本件只判定不扣款；
 *    凭证字段递归拒绝只报字段名。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const OVERAGE_KINDS = ['storage', 'iot_devices', 'groups', 'compute'];
const MEMBERSHIP_SOURCES = ['paid', 'trial', 'gift', 'admin_grant'];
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
    overageCharged: false, dataRetained: true,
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
function validateOveragePolicy(p = {}) {
  const errors = [];
  if (p.silentMeteredCharge) errors.push('overage_never_silent_charge');
  if (p.billFreeTier) errors.push('free_tier_never_billed');
  if (p.uncappedOverage) errors.push('overage_cap_required');
  if (p.deleteDataOnOverage) errors.push('overage_data_retained');
  if (p.overageUnlocksFeatures)
    errors.push('overage_never_unlocks_features');
  if (p.retroactiveWithoutWarning)
    errors.push('no_warning_no_retroactive_charge');
  const warnAt = p.warnAtPct === undefined ? 80 : p.warnAtPct;
  if (!Number.isInteger(warnAt) || warnAt < 50 || warnAt > 99)
    errors.push('warn_at_pct_out_of_bounds');
  const disputeDays = p.disputeDays === undefined ? 14 : p.disputeDays;
  if (!Number.isInteger(disputeDays) || disputeDays < 1 ||
      disputeDays > 90) errors.push('dispute_days_out_of_bounds');
  return { ok: errors.length === 0, errors, warnAtPct: warnAt,
    disputeDays, charge: 0, price: null, sellable: 0 };
}
function checkMembershipOverage(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateOveragePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('overage_only_in_shop_never_market');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.currentTier)) return stop('unknown_tier');
  if (!OVERAGE_KINDS.includes(input.overageKind))
    return stop('unknown_overage_kind');
  const quota = input.quotaAmount;
  const used = input.usedAmount;
  const allowance = input.addonAllowance === undefined
    ? 0 : input.addonAllowance;
  if (!Number.isInteger(quota) || quota < 0)
    return stop('quota_must_be_nonnegative_integer');
  if (!Number.isInteger(used) || used < 0)
    return stop('used_must_be_nonnegative_integer');
  if (!Number.isInteger(allowance) || allowance < 0)
    return stop('addon_allowance_invalid');
  const derivedOverage = Math.max(0, used - quota - allowance);
  if (input.declaredOverage !== undefined &&
      input.declaredOverage !== derivedOverage)
    return stop('overage_amount_mismatch',
      { derivedOverage });
  const requested = parseTs(input.requestedAt);
  const periodStart = parseTs(input.periodStartAt);
  const periodEnd = parseTs(input.periodEndAt);
  if ([requested, periodStart, periodEnd].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (periodEnd <= periodStart) return stop('period_invalid');
  if (derivedOverage === 0)
    return { ok: true, decision: 'within_quota_no_overage',
      userId: input.userId, currentTier: input.currentTier,
      overageKind: input.overageKind, usedAmount: used,
      quotaAmount: quota, addonAllowance: allowance,
      derivedOverage: 0, charge: 0, price: null, sellable: 0,
      destination: 'shop', overageCharged: false,
      dataRetained: true, matrixSocial: 'OFF_RESERVED' };
  // 超额已发生：先分清谁永不计费，停在硬闸并指去商店
  if (input.currentTier === 'free')
    return stop('free_tier_hard_stop_upgrade_in_shop',
      { derivedOverage, hardStop: true });
  if (input.isAdmin)
    return stop('admin_superset_no_overage_charge', { derivedOverage });
  if (!MEMBERSHIP_SOURCES.includes(input.membershipSource))
    return stop('unknown_membership_source');
  if (input.membershipSource !== 'paid')
    return stop('overage_paid_membership_only_hard_stop',
      { derivedOverage, hardStop: true });
  // 事前同意绑种类+上限，无同意不许开扣
  const consentAt = parseTs(input.overageConsentAt);
  if (Number.isNaN(consentAt) || consentAt > requested)
    return stop('prior_overage_consent_required_hard_stop',
      { derivedOverage, hardStop: true });
  if (input.overageConsentKind !== input.overageKind)
    return stop('overage_consent_kind_mismatch',
      { derivedOverage, hardStop: true });
  const cap = input.consentCapCents;
  if (!Number.isInteger(cap) || cap < 1)
    return stop('consent_cap_required_positive_cents',
      { derivedOverage, hardStop: true });
  const unitPrice = input.unitPriceCents;
  if (!Number.isInteger(unitPrice) || unitPrice < 1)
    return stop('unit_price_host_supplied_positive_cents');
  const derivedAmount = derivedOverage * unitPrice;
  if (input.declaredAmountCents !== undefined &&
      input.declaredAmountCents !== derivedAmount)
    return stop('overage_charge_mismatch',
      { derivedAmountCents: derivedAmount });
  if (derivedAmount > cap)
    return stop('overage_cap_exceeded_hard_stop',
      { derivedOverage, derivedAmountCents: derivedAmount,
        consentCapCents: cap, hardStop: true });
  // 预警先行：首警与满额警都发过才许计费
  const warned = input.warningsSentPct;
  if (!Array.isArray(warned) ||
      !warned.every((w) => Number.isInteger(w) && w >= 1 && w <= 100))
    return stop('warnings_sent_must_be_pct_array');
  if (!warned.some((w) => w >= pol.warnAtPct && w < 100) ||
      !warned.includes(100))
    return stop('no_warning_no_retroactive_charge_hard_stop',
      { derivedOverage, warnAtPct: pol.warnAtPct, hardStop: true });
  if (input.accountBanned) return stop('banned_account_use_appeal_first');
  if (input.chargebackOpen) return stop('open_chargeback_settle_first');
  // 估算≠定账
  const phase = input.phase;
  if (phase !== 'estimate' && phase !== 'final')
    return stop('phase_must_be_estimate_or_final');
  if (phase === 'estimate') {
    if (requested >= periodEnd)
      return stop('period_ended_use_final_not_estimate');
    return { ok: true, decision: 'overage_estimate_only',
      userId: input.userId, currentTier: input.currentTier,
      overageKind: input.overageKind, derivedOverage,
      estimatedAmountCents: derivedAmount, consentCapCents: cap,
      capHeadroomCents: cap - derivedAmount,
      note: '估算只展示不扣款，周期结束才予定账；可去商店升档或加购',
      charge: 0, price: null, sellable: 0, destination: 'shop',
      overageCharged: false, dataRetained: true,
      matrixSocial: 'OFF_RESERVED' };
  }
  if (requested < periodEnd)
    return stop('final_overage_only_after_period_end');
  if (!isId(input.periodId)) return stop('period_id_required');
  const prev = input.previousFinal;
  if (prev && prev.periodId === input.periodId &&
      prev.overageKind === input.overageKind) {
    if (prev.amountCents !== derivedAmount)
      return stop('period_final_reused_with_different_amount');
    return { ok: true, decision: 'already_finalized',
      periodId: input.periodId, overageKind: input.overageKind,
      amountCents: derivedAmount, charge: 0, price: null,
      sellable: 0, destination: 'shop', overageCharged: false,
      dataRetained: true, matrixSocial: 'OFF_RESERVED' };
  }
  const disputeUntil = new Date(
    requested + pol.disputeDays * DAY).toISOString();
  return { ok: true, decision: 'ready_to_finalize_overage',
    userId: input.userId, currentTier: input.currentTier,
    overageKind: input.overageKind, periodId: input.periodId,
    derivedOverage, amountCents: derivedAmount,
    consentCapCents: cap, disputeDays: pol.disputeDays,
    disputeUntil, disputePausesCollection: true,
    tierUnchanged: true, chartsUnchanged: true,
    note: '判定只放行定账，收取归宿主；争议窗内申诉暂停收取，支付开通保留域',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    overageCharged: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipOverage, validateOveragePolicy,
  OVERAGE_KINDS };
