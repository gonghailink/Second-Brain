'use strict';
/** seat_allocation_check.js — 会员席位分配校验（纯逻辑，草案面）
 * 会员管理下一步：高档会员把席位分给家人/团队成员。与
 * gift_membership（买一份送人、受赠人独立周期）/invite
 * （邀人建号）/join（加入群/团队）/quota（配额数）分工，
 * 专管「席位跟着主账号档位走」：席位数按档位、宿主可配
 * 置（默认草案 free0/entry0/medium2/advanced5，未定版不
 * 冒充承诺，配置须单调不减）；每席位是成员自己的账号
 * （一邮箱一账号），永不共享主账号密码/Key/私有数据/
 * 商店结算；席位成员享主档开关派生（复用 membership_
 * switch），但矩阵平台保留关照样打不开；席位不可转分
 * （防席位倒卖/养号）；主账号到期/降档席位自动收回、
 * 成员回落自己档位、数据保留不删、通知必达；主账号
 * 移除席位须通知成员，成员可自行退出；成员已有更高自
 * 购档不降档。开通/升级去商店永不去市场。本件只判定
 * 意图：不联网不落库不真开通不扣款，price=null、
 * sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const { checkTierChange } = require('./membership_switch_check.js');

const DEFAULT_SEATS = Object.freeze({ free: 0, entry: 0, medium: 2, advanced: 5 });
const MAX_SEATS = 50;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function tierIndex(id) { return TIERS.findIndex((t) => t.id === id); }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
/** 席位表：宿主覆盖可配置，须全档齐、整数有界、单调不减。 */
function seatTable(overrides) {
  const table = { ...DEFAULT_SEATS, ...(overrides || {}) };
  let prev = -1;
  for (const t of TIERS) {
    const v = table[t.id];
    if (!Number.isInteger(v) || v < 0 || v > MAX_SEATS) return null;
    if (v < prev) return null;
    prev = v;
  }
  if (Object.keys(table).some((k) => tierIndex(k) < 0)) return null;
  return table;
}

function validateSeatPolicy(p = {}) {
  const errors = [];
  if (p.shareOwnerCredentials) errors.push('seat_never_shares_owner_credentials');
  if (p.shareOwnerPrivateData) errors.push('seat_never_shares_owner_private_data');
  if (p.shareOwnerShopSettlement) errors.push('seat_never_shares_shop_settlement');
  if (p.seatCanReshare) errors.push('seat_not_resharable');
  if (p.seatBypassesReservedOff) errors.push('platform_reserved_switch_highest');
  if (p.deleteMemberDataOnReclaim) errors.push('reclaim_keeps_member_data');
  if (p.silentRemoveSeat) errors.push('seat_removal_notifies_member');
  if (p.downgradeMemberOwnTier) errors.push('member_own_higher_tier_kept');
  if (p.seatsAtMarket) errors.push('seats_at_shop_never_market');
  if (p.seatCountsFinalized) errors.push('seat_counts_draft_not_finalized');
  if (seatTable(p.seatOverrides) === null) errors.push('bad_seat_table');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}

function seatBase(input, table) {
  return { ownerId: input.ownerId, ownerTier: input.ownerTier,
    seatLimit: table[input.ownerTier], seatCountsStatus: 'draft',
    dataRetained: true, deleteContent: false,
    charge: 0, price: null, sellable: 0 };
}
function parseMembers(input) {
  const members = input.seatMemberIds || [];
  if (!Array.isArray(members) || members.some((m) => !isId(m))) return null;
  if (new Set(members).size !== members.length) return null;
  if (members.includes(input.ownerId)) return null;
  return members;
}

/** 分配席位：主账号亲手分、成员自愿接受、超额去商店升档。 */
function allocateSeat(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateSeatPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const table = seatTable((input.policy || {}).seatOverrides);
  if (!isId(input.ownerId) || !isId(input.memberId) || !isId(input.actorId)) {
    return stop('missing_ids');
  }
  if (tierIndex(input.ownerTier) < 0) return stop('unknown_tier');
  const memberOwnTier = input.memberOwnTier || 'free';
  if (tierIndex(memberOwnTier) < 0) return stop('unknown_member_tier');
  if (input.actorId !== input.ownerId) return stop('owner_allocates_own_seats_only');
  if (input.memberId === input.ownerId) return stop('owner_is_not_a_seat');
  if (input.memberAccepted !== true) return stop('member_accepts_personally');
  const members = parseMembers(input);
  if (members === null) return stop('bad_seat_member_list');
  const base = { ...seatBase(input, table), memberId: input.memberId,
    noticeRequired: true, memberOwnAccount: true,
    sharesOwnerCredentials: false, sharesOwnerPrivateData: false,
    sharesShopSettlement: false, seatResharable: false };
  if (members.includes(input.memberId)) {
    return { decision: 'duplicate_seat_idempotent', ok: true,
      action: 'none', seatsUsed: members.length, ...base };
  }
  if (members.length >= table[input.ownerTier]) {
    return { decision: 'seat_limit_reached', ok: true, action: 'none',
      seatsUsed: members.length, goTo: 'shop', upgradeTier: 'medium',
      ...base };
  }
  const effectiveTier = tierIndex(memberOwnTier) > tierIndex(input.ownerTier)
    ? memberOwnTier : input.ownerTier;
  const change = checkTierChange({ fromTier: memberOwnTier,
    toTier: effectiveTier, singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  if (!change.ok) return change;
  return { decision: 'allocate_seat', ok: true,
    action: 'open_seat_switches', seatsUsed: members.length + 1,
    effectiveTier, memberOwnTier, opened: change.opened,
    manualSteps: 0, reservedStillOff: change.reservedStillOff,
    reclaimOnOwnerExpiryOrDowngrade: true, ...base };
}

/** 收回席位：主账号移除/成员退出/主档到期降档，数据保留。 */
function reclaimSeat(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateSeatPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const table = seatTable((input.policy || {}).seatOverrides);
  if (!isId(input.ownerId) || !isId(input.memberId) || !isId(input.actorId)) {
    return stop('missing_ids');
  }
  if (tierIndex(input.ownerTier) < 0) return stop('unknown_tier');
  const memberOwnTier = input.memberOwnTier || 'free';
  if (tierIndex(memberOwnTier) < 0) return stop('unknown_member_tier');
  const reasons = ['owner_remove', 'member_leave', 'owner_expired', 'owner_downgraded'];
  if (!reasons.includes(input.reason)) return stop('unknown_reclaim_reason');
  if (input.reason === 'owner_remove' && input.actorId !== input.ownerId) {
    return stop('owner_removes_own_seats_only');
  }
  if (input.reason === 'member_leave' && input.actorId !== input.memberId) {
    return stop('member_leaves_personally');
  }
  const members = parseMembers(input);
  if (members === null) return stop('bad_seat_member_list');
  const base = { ...seatBase(input, table), memberId: input.memberId,
    reason: input.reason, noticeRequired: true, refund: 0 };
  if (!members.includes(input.memberId)) {
    return { decision: 'reclaim_noop_not_seated', ok: true,
      action: 'none', seatsUsed: members.length, ...base };
  }
  // 主档降档后席位仍在新限额内且非移除/退出：不收回。
  if (input.reason === 'owner_downgraded'
      && members.length <= table[input.ownerTier]) {
    return { decision: 'seat_kept_within_new_limit', ok: true,
      action: 'none', seatsUsed: members.length,
      effectiveTier: tierIndex(memberOwnTier) > tierIndex(input.ownerTier)
        ? memberOwnTier : input.ownerTier, ...base };
  }
  const change = checkTierChange({ fromTier: tierIndex(memberOwnTier)
      > tierIndex(input.ownerTier) ? memberOwnTier : input.ownerTier,
    toTier: memberOwnTier, singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  if (!change.ok) return change;
  return { decision: 'reclaim_seat', ok: true,
    action: 'close_seat_switches_keep_data',
    seatsUsed: members.length - 1, effectiveTier: memberOwnTier,
    closed: change.closed, manualSteps: 0,
    singleGrantsKept: change.singleGrantsKept,
    repurchaseGoTo: 'shop', ...base };
}

module.exports = { DEFAULT_SEATS, MAX_SEATS, seatTable,
  validateSeatPolicy, allocateSeat, reclaimSeat };
