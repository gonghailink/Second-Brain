'use strict';
/** membership_family_plan_check.js — 会员家庭计划校验
 * （纯逻辑，图纸行:会员系统）
 * 与 seat_allocation（团队席位）/invite（邀人建号）/share
 * （内容分享）/gift_membership（赠送会员）分工：本件专管
 * 「付费组织者把同住家人纳入同一会员计划」的资格判定，
 * 防名额转卖、防组织者窥看家人数据、防未成年无监护同意。
 * 铁律：
 *  - 共享的是档位权益，不是数据：每位成员账号、空间、Key、
 *    私人数据完全隔离，组织者永不看成员原始数据，策略层
 *    也不许开数据共享/位置追踪；
 *  - 组织者须真付费且未过期（试用/赠送/管理员授予期不算，
 *    管理员超集不用家庭计划），成员已有付费档不叠加；
 *  - 名额有界（草案默认含组织者 5 人、宿主可配置 2–10，
 *    未定版不冒充承诺），名额永不转卖/收费，成员不向
 *    组织者付费买位；同住只认宿主见证标记，不收精确位置；
 *  - 双方新鲜同意，未成年须监护人同意；换家庭有冷静期
 *    （草案默认 30 天、宿主可配置 0–90）防名额倒卖轮换；
 *  - 组织者到期/降档，成员权益同步回落自身档位，数据
 *    保留不删；同家庭重复加入幂等 already_member；
 *  - 去商店永不去市场，矩阵社交 OFF_RESERVED 不解锁；
 *    price=null、sellable=0、charge=0；凭证/精确位置字段
 *    递归拒绝只报字段名。本件只判定不落库不真开通。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const PAID_TIERS = TIER_IDS.filter((id) => id !== 'free');
const DEFAULT_ELIGIBLE = Object.freeze(['medium', 'advanced']);
const DEFAULT_MAX_MEMBERS = 5;
const DEFAULT_COOLDOWN_DAYS = 30;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer', 'preciseLocation', 'gpsCoordinates', 'homeAddressProof'];

function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    familyBenefitGranted: false, organizerCanSeeMemberData: false,
    memberDataRetained: true, matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function parseTime(v) {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:?\d{2})$/.test(v))
    return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}
function validateFamilyPolicy(p = {}) {
  const errors = [];
  if (p.sellSlots) errors.push('family_slots_never_sold');
  if (p.organizerSeesMemberData)
    errors.push('organizer_never_sees_member_data');
  if (p.shareMemberData) errors.push('family_shares_tier_not_data');
  if (p.locationTrackingRequired)
    errors.push('precise_location_never_required');
  if (p.minorWithoutGuardian)
    errors.push('minor_requires_guardian_consent');
  let eligibleTiers = [...DEFAULT_ELIGIBLE];
  if (p.eligibleTiers !== undefined) {
    if (!Array.isArray(p.eligibleTiers) || p.eligibleTiers.length === 0 ||
        p.eligibleTiers.some((id) => !PAID_TIERS.includes(id)) ||
        new Set(p.eligibleTiers).size !== p.eligibleTiers.length)
      errors.push('eligible_tiers_must_be_unique_paid_tiers');
    else eligibleTiers = [...p.eligibleTiers];
  }
  let maxMembers = DEFAULT_MAX_MEMBERS;
  if (p.maxMembers !== undefined) {
    if (!Number.isInteger(p.maxMembers) ||
        p.maxMembers < 2 || p.maxMembers > 10)
      errors.push('max_members_out_of_bounds');
    else maxMembers = p.maxMembers;
  }
  let cooldownDays = DEFAULT_COOLDOWN_DAYS;
  if (p.cooldownDays !== undefined) {
    if (!Number.isInteger(p.cooldownDays) ||
        p.cooldownDays < 0 || p.cooldownDays > 90)
      errors.push('cooldown_days_out_of_bounds');
    else cooldownDays = p.cooldownDays;
  }
  return { ok: errors.length === 0, errors, eligibleTiers,
    maxMembers, cooldownDays, charge: 0, price: null, sellable: 0 };
}
function checkMembershipFamilyPlan(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected', { field: bad });
  const pol = validateFamilyPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('family_plan_only_in_shop_never_market');
  if (!isId(input.organizerId) || !isId(input.memberId) ||
      !isId(input.familyId))
    return stop('organizer_member_family_id_required');
  if (input.organizerId === input.memberId)
    return stop('organizer_cannot_join_own_family_as_member');
  if (!TIER_IDS.includes(input.organizerTier) ||
      !TIER_IDS.includes(input.memberOwnTier))
    return stop('unknown_tier');
  if (input.isAdmin) return stop('admin_superset_no_family_plan_needed');
  if (!pol.eligibleTiers.includes(input.organizerTier))
    return stop('organizer_tier_not_family_eligible', {
      eligibleTiers: pol.eligibleTiers });
  if (input.organizerTermKind !== 'paid')
    return stop('only_real_paid_organizer_term_counts');
  if (input.memberOwnTier !== 'free')
    return stop('member_already_paid_no_stacking');
  if (input.organizerBanned || input.memberBanned)
    return stop('banned_account_resolve_appeal_first');
  if (input.organizerInDebt || input.memberInDebt)
    return stop('debt_resolve_billing_first');
  if (input.memberPaidForSlot || input.slotPriceCents > 0)
    return stop('family_slots_never_sold');
  const requestedAt = parseTime(input.requestedAt);
  const expiresAt = parseTime(input.organizerExpiresAt);
  if (requestedAt === null || expiresAt === null)
    return stop('timezone_aware_times_required');
  if (expiresAt <= requestedAt)
    return stop('organizer_term_already_expired');
  if (input.currentFamilyId !== undefined &&
      input.currentFamilyId !== null) {
    if (input.currentFamilyId === input.familyId)
      return { ok: true, decision: 'already_member', charge: 0,
        price: null, sellable: 0, destination: 'shop',
        familyBenefitGranted: false,
        organizerCanSeeMemberData: false, memberDataRetained: true,
        matrixSocial: 'OFF_RESERVED' };
    return stop('member_already_in_another_family');
  }
  if (!input.organizerConsent || !input.memberConsent)
    return stop('both_sides_fresh_consent_required');
  if (input.isMinor &&
      (!input.guardianConsent || !isId(input.guardianId)))
    return stop('minor_requires_guardian_consent');
  if (!input.householdAttested)
    return stop('household_attestation_required_no_location_proof');
  if (!Array.isArray(input.currentMemberIds) ||
      input.currentMemberIds.some((id) => !isId(id)) ||
      new Set(input.currentMemberIds).size !==
        input.currentMemberIds.length ||
      input.currentMemberIds.includes(input.organizerId) ||
      input.currentMemberIds.includes(input.memberId))
    return stop('current_member_list_invalid');
  const derivedSeatsAfter = input.currentMemberIds.length + 2;
  if (derivedSeatsAfter > pol.maxMembers)
    return stop('family_plan_full', {
      maxMembers: pol.maxMembers, derivedSeatsAfter });
  if (input.declaredSeatsAfter !== undefined &&
      input.declaredSeatsAfter !== derivedSeatsAfter)
    return stop('declared_seats_mismatch', { derivedSeatsAfter });
  if (input.lastFamilyLeftAt !== undefined &&
      input.lastFamilyLeftAt !== null) {
    const leftAt = parseTime(input.lastFamilyLeftAt);
    if (leftAt === null) return stop('timezone_aware_times_required');
    if (leftAt > requestedAt) return stop('left_time_in_future');
    const eligibleAt = leftAt + pol.cooldownDays * 86400000;
    if (requestedAt < eligibleAt)
      return stop('family_switch_cooldown', {
        eligibleAt: new Date(eligibleAt).toISOString() });
  }
  return { ok: true, decision: 'ready_to_join', charge: 0,
    price: null, sellable: 0, destination: 'shop',
    familyBenefitGranted: false, effectiveTier: input.organizerTier,
    benefitEndsAt: input.organizerExpiresAt, derivedSeatsAfter,
    maxMembers: pol.maxMembers, ownDataIsolated: true,
    organizerCanSeeMemberData: false, memberDataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipFamilyPlan, validateFamilyPolicy,
  DEFAULT_ELIGIBLE, DEFAULT_MAX_MEMBERS, DEFAULT_COOLDOWN_DAYS };
