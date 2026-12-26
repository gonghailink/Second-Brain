'use strict';
/** membership_account_merge_check.js — 会员账号合并校验（纯逻辑，图纸行:会员系统）
 * 与 membership_transfer（把剩余付费期转给另一个人）/
 * account_deletion（删号）/seat_allocation（席位分给成员）/
 * gift_membership（赠送兑换）分工：本件专管「同一个人两个
 * 账号合并成一个」时会员权益怎么算（一邮箱一账号，合并是
 * 收拾重复账号，不是转让、不是养号合并套利）。
 * 铁律：
 *  - 两边都须宿主核验为同一人所有 + 两边新鲜明示同意，
 *    缺一不开合并；合并不可逆须明示确认，不静默合并；
 *  - 付费期永不叠加：同档取较晚到期，重叠天数不顺延、
 *    不折现（防双账号买重叠期拼时长）；异档高档先行、
 *    高档到期后低档剩余期接续成分段，不没收已付时间；
 *  - 试用/赠送/管理员授予期不并入付费期、不重发试用；
 *    管理员超集账号不参与合并；
 *  - 数据两边都保留、用量相加，超合并后配额只明报 +
 *    去商店升级，永不为合并删数据；来源账号自动续费
 *    取消防双扣，只留目标账号的续费同意；
 *  - 来源有店铺上架/待结算/群主身份/欠款/拒付/封禁/
 *    法律冻结，先走各自流程（防借合并逃封逃债）；
 *  - 同 mergeId 幂等 already_merged，同号换账号对判错；
 *  - 本件只判定不执行合并，mergeExecuted 恒 false，
 *    price=null、sellable=0、charge=0，矩阵社交
 *    OFF_RESERVED 不因合并解锁；凭证字段递归拒绝只报
 *    字段名不回显。 */
const { TIERS } = require('./tier_charts.js');
const { DEFAULT_QUOTAS } = require('./quota_check.js');
const TIER_IDS = TIERS.map((t) => t.id);
const RANK = Object.fromEntries(TIER_IDS.map((id, i) => [id, i]));
const TERM_SOURCES = ['paid', 'trial', 'gift', 'admin_grant', 'none'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization', 'bearer'];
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
  return { ok: false, decision: 'stop', reason, charge: 0, price: null,
    sellable: 0, destination: 'personal_center', mergeExecuted: false,
    membershipGranted: false, manualSteps: 0, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function parseTs(v) {
  if (typeof v !== 'string' || !/[Tt ]\d{2}:\d{2}/.test(v)) return NaN;
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())) return NaN; // 须带时区
  return Date.parse(v);
}
function validateAccountMergePolicy(p = {}) {
  const errors = [];
  if (p.stackPaidTerms) errors.push('paid_terms_never_stack');
  if (p.deleteSourceData) errors.push('source_data_never_deleted');
  if (p.silentMerge) errors.push('merge_needs_both_consents');
  if (p.mergeDifferentOwners) errors.push('merge_same_owner_only');
  if (p.cashOutOverlap) errors.push('overlap_never_cashed_out');
  if (p.keepBothAutoRenew) errors.push('source_auto_renew_cancelled');
  const win = p.consentWindowMinutes === undefined
    ? 30 : p.consentWindowMinutes;
  if (!Number.isInteger(win) || win < 5 || win > 1440)
    errors.push('consent_window_out_of_bounds');
  return { ok: errors.length === 0, errors, consentWindowMinutes: win,
    charge: 0, price: null, sellable: 0 };
}
function checkAccount(side, label) {
  if (!side || typeof side !== 'object') return `${label}_required`;
  if (!isId(side.userId)) return `${label}_user_id_required`;
  if (!TIER_IDS.includes(side.tier)) return `${label}_unknown_tier`;
  if (!TERM_SOURCES.includes(side.termSource))
    return `${label}_unknown_term_source`;
  if (side.isAdmin) return 'admin_superset_never_merged';
  if (side.tier === 'free' && side.termSource !== 'none')
    return `${label}_free_has_no_paid_term`;
  if (side.tier !== 'free' && side.termSource === 'none')
    return `${label}_paid_tier_needs_term_source`;
  if (side.tier !== 'free' && Number.isNaN(parseTs(side.termEndsAt)))
    return `${label}_term_end_must_carry_timezone`;
  if (!Number.isInteger(side.storageUsedBytes) || side.storageUsedBytes < 0)
    return `${label}_storage_used_invalid`;
  return null;
}
function checkMembershipAccountMerge(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateAccountMergePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'personal_center')
    return stop('merge_only_in_personal_center_never_market');
  if (!isId(input.mergeId)) return stop('merge_id_required');
  const srcErr = checkAccount(input.source, 'source');
  if (srcErr) return stop(srcErr);
  const tgtErr = checkAccount(input.target, 'target');
  if (tgtErr) return stop(tgtErr);
  const { source, target } = input;
  if (source.userId === target.userId)
    return stop('cannot_merge_account_into_itself');
  if (input.sameOwnerVerified !== true)
    return stop('same_owner_verification_required');
  if (input.irreversibleAcknowledged !== true)
    return stop('irreversible_merge_must_be_acknowledged');
  if (input.dataRetained !== true)
    return stop('data_retention_must_be_confirmed');
  const requested = parseTs(input.requestedAt);
  if (Number.isNaN(requested))
    return stop('timestamps_must_carry_timezone');
  for (const [label, at] of [['source', input.sourceConsentAt],
      ['target', input.targetConsentAt]]) {
    const consent = parseTs(at);
    if (Number.isNaN(consent))
      return stop(`${label}_consent_required_with_timezone`);
    if (consent > requested ||
        requested - consent > pol.consentWindowMinutes * 60000)
      return stop(`${label}_consent_must_be_fresh`);
  }
  const blockers = [
    ['sourceBanned', 'banned_source_use_appeal_first_no_merge_escape'],
    ['targetBanned', 'banned_target_use_appeal_first'],
    ['chargebackOpen', 'open_chargeback_settle_first'],
    ['legalHold', 'legal_hold_blocks_merge'],
    ['sourceHasShopListings', 'transfer_shop_listings_first'],
    ['sourcePendingSettlement', 'settle_pending_payout_first'],
    ['sourceOwnsGroups', 'transfer_group_ownership_first'],
  ];
  for (const [flag, reason] of blockers)
    if (input[flag]) return stop(reason);
  const debt = input.outstandingDebtCents === undefined
    ? 0 : input.outstandingDebtCents;
  if (!Number.isInteger(debt) || debt < 0)
    return stop('debt_must_be_nonnegative_integer_cents');
  if (debt > 0) return stop('outstanding_debt_settle_first',
    { outstandingDebtCents: debt });
  const prev = input.previousMerge;
  if (prev && prev.mergeId === input.mergeId) {
    if (prev.sourceUserId !== source.userId ||
        prev.targetUserId !== target.userId)
      return stop('merge_id_reused_with_different_accounts');
    return { ok: true, decision: 'already_merged', mergeId: input.mergeId,
      survivingUserId: target.userId, charge: 0, price: null, sellable: 0,
      destination: 'personal_center', mergeExecuted: false,
      membershipGranted: false, manualSteps: 0 };
  }
  // 只有真付费期进分段；试用/赠送/授予期不并入、不重发试用
  const paid = [source, target]
    .filter((a) => a.tier !== 'free' && a.termSource === 'paid')
    .map((a) => ({ tier: a.tier, endsAt: parseTs(a.termEndsAt) }))
    .filter((a) => a.endsAt > requested)
    .sort((a, b) => RANK[b.tier] - RANK[a.tier] || b.endsAt - a.endsAt);
  const segments = [];
  let overlapNotStackedDays = 0;
  if (paid.length > 0) {
    const primary = paid[0];
    segments.push({ tier: primary.tier,
      from: new Date(requested).toISOString(),
      until: new Date(primary.endsAt).toISOString() });
    const other = paid[1];
    if (other) {
      overlapNotStackedDays = Math.max(0,
        Math.floor((Math.min(primary.endsAt, other.endsAt) - requested) / DAY));
      if (other.endsAt > primary.endsAt)
        segments.push({ tier: other.tier,
          from: new Date(primary.endsAt).toISOString(),
          until: new Date(other.endsAt).toISOString() });
    }
  }
  const effectiveTier = segments.length ? segments[0].tier : 'free';
  const effectiveEndsAt = segments.length ? segments[0].until : null;
  if (input.declaredEffectiveTier !== undefined &&
      input.declaredEffectiveTier !== effectiveTier)
    return stop('declared_tier_mismatch', { derivedEffectiveTier: effectiveTier });
  if (input.declaredEffectiveEndsAt !== undefined &&
      parseTs(input.declaredEffectiveEndsAt) !==
        (effectiveEndsAt ? Date.parse(effectiveEndsAt) : NaN))
    return stop('declared_term_end_mismatch_no_stacking',
      { derivedEffectiveEndsAt: effectiveEndsAt });
  const storageUsedBytes = source.storageUsedBytes + target.storageUsedBytes;
  const storageQuotaBytes = DEFAULT_QUOTAS[effectiveTier].storageBytes;
  const overQuotaBytes = Math.max(0, storageUsedBytes - storageQuotaBytes);
  return { ok: true, decision: 'ready_to_merge', mergeId: input.mergeId,
    survivingUserId: target.userId, closedUserId: source.userId,
    effectiveTier, effectiveEndsAt, segments, overlapNotStackedDays,
    nonPaidTermsCarried: false, newTrialGranted: false,
    sourceAutoRenewCancelled: source.autoRenew === true,
    targetAutoRenewKept: target.autoRenew === true,
    storageUsedBytes, storageQuotaBytes, overQuotaBytes,
    overQuotaAction: overQuotaBytes > 0 ? 'shop' : null,
    dataRetained: true, matrixSocial: 'OFF_RESERVED',
    note: '判定只放行合并，执行归宿主；付费期不叠加，数据不删',
    charge: 0, price: null, sellable: 0, destination: 'personal_center',
    mergeExecuted: false, membershipGranted: false, manualSteps: 0 };
}
module.exports = { checkMembershipAccountMerge,
  validateAccountMergePolicy, TERM_SOURCES };
