// 意义引擎总线会员赠送片 · 新功能(liudi-new-s6w103-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员赠送口径模型,不真收费、不真赠送开通、不碰 D1、不部署。
//   赠送计划备齐≠已赠出≠已认领≠已收费≠已开通售卖,金额不出现
//   不计算,price=null。
// - 与转移/优惠/试用片分工:转移管已有剩余权益守恒搬移,优惠管
//   折扣率,试用管试用期;本片管一笔新赠权益从赠送人到收礼人
//   ——收礼人不收费、不被悄悄开通,认领同意后才生效;赠送不是
//   转售,不得有对价,平台分成与售卖走会员售卖口径不私下卖会员。
// - 赠送人出资留痕:用户赠送须支付确认证据引用(本片不收费、
//   不验金额);平台/运营赠送与高级档赠送须指挥官批准证据;
//   运营代赠须批准证据。免费档不赠(免费本就可用,赠了是垫数)。
// - 防滥用:自赠恒挡(赠送人=收礼人);赠出的权益不得再转赠
//   (gift-of-gift 恒挡,防连环转手洗权益);时长上限/每赠送人
//   上限/每收礼人上限全部配置注入不写死,未配置不开新赠
//   (fail-closed,不垫不限额)。
// - 认领才生效:认领须收礼人本人或其用户 AI(同一权限同一开关,
//   不另开 AI 行)+认领同意证据;认领窗过期未认领即失效不自动
//   开通;收礼人当前档高于赠送档时认领恒挡,不悄悄降档;同档
//   认领到期取现到期与认领+赠送时长中较晚者,不缩短已有权益。
// - 撤销/拒绝分开:未认领可撤销(须理由+证据);已认领不可撤销,
//   出事走回滚/退费另账不假装没赠;收礼人可拒绝,拒绝后不可
//   再认领;撤销与拒绝同存判矛盾恒挡。
// - 声明总数/逐档数/指纹重算全等,空批恒不通过,单批超上限
//   挡下分批,重复不双计。指纹为 FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

const TIER_RANK: Record<MembershipTier, number> = {
  free: 0,
  entry: 1,
  mid: 2,
  high: 3,
};

/** 赠送种类登记:种类外不自创。 */
export const MEMBERSHIP_GIFT_KINDS = ['user-gift', 'platform-gift', 'vendor-gift'] as const;
export type MembershipGiftKind = (typeof MEMBERSHIP_GIFT_KINDS)[number];

/** 赠送原因登记:原因外不自创。 */
export const MEMBERSHIP_GIFT_REASONS = [
  'friend-family',
  'team-member',
  'onboarding',
  'promotion',
  'operator-correction',
] as const;
export type MembershipGiftReason = (typeof MEMBERSHIP_GIFT_REASONS)[number];

/** 发起方登记:本人/用户 AI 同一权限;运营代赠须批准证据。 */
export const MEMBERSHIP_GIFT_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipGiftRequester = (typeof MEMBERSHIP_GIFT_REQUESTERS)[number];

/** 一笔会员赠送:只记档位/时长/认领窗/同意与证据引用,不记金额。 */
export interface MembershipGift {
  giftId: string;
  kind: MembershipGiftKind;
  reason: MembershipGiftReason;
  requester: MembershipGiftRequester;
  giverId: string;
  recipientId: string;
  /** 赠送档;免费档不赠。 */
  giftTier: MembershipTier;
  /** 赠送时长天数:正整数,不超配置上限。 */
  durationDays: number;
  /** 赠出时刻 ISO。 */
  issuedAt: string;
  /** 认领截止 ISO;恰到截止未认领即失效。 */
  claimDeadline: string;
  /** 用户赠送支付确认证据引用;本片不收费不验金额。 */
  paymentEvidenceRef?: string | null;
  /** 平台/运营/高级档赠送指挥官批准证据引用。 */
  approvalEvidenceRef?: string | null;
  /** 有对价=转售,恒挡;赠送不得有对价。 */
  hasConsideration?: boolean;
  /** 本笔本身是转赠来的权益,恒挡防连环转手。 */
  giftOfGift?: boolean;
  /** 认领时刻 ISO;须同时带认领同意证据与认领人。 */
  claimedAt?: string | null;
  claimEvidenceRef?: string | null;
  /** 认领人:须为收礼人本人或其用户 AI 标识。 */
  claimedBy?: string | null;
  /** 收礼人认领时当前档;高于赠送档认领恒挡不降档。 */
  recipientTierAtClaim?: MembershipTier | null;
  /** 收礼人认领时现到期 ISO(同档续期取较晚者);无则 null。 */
  recipientExpiresAtAtClaim?: string | null;
  /** 撤销时刻 ISO;仅未认领可撤销,须理由+证据。 */
  revokedAt?: string | null;
  revokeReason?: string | null;
  revokeEvidenceRef?: string | null;
  /** 拒绝时刻 ISO;收礼人拒绝后不可再认领。 */
  declinedAt?: string | null;
  declineEvidenceRef?: string | null;
}

export interface GiftConfig {
  /** 赠送时长上限天数(配置注入不写死):未配置不开新赠。 */
  maxGiftDays?: number;
  /** 每赠送人赠送笔数上限(配置注入):未配置不开新赠。 */
  maxGiftsPerGiver?: number;
  /** 每收礼人可收笔数上限(配置注入):未配置不认领。 */
  maxGiftsPerRecipient?: number;
  /** 单批上限(可配);超限挡下分批。 */
  maxBatchSize?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,赠/认领/撤销/拒绝抛。 */
  enabled?: boolean;
}

export type GiftState =
  | 'pending-claim' // 已赠出待认领,未生效
  | 'claimed' // 已认领生效(模型判定,≠真开通)
  | 'expired-unclaimed' // 认领窗过期未认领,失效不自动开通
  | 'revoked' // 未认领已撤销
  | 'declined' // 收礼人已拒绝
  | 'invalid'; // 记录坏,fail-closed

export interface GiftEvaluation {
  state: GiftState;
  giftId: string;
  giftTier: MembershipTier;
  durationDays: number;
  /** 收礼人收费恒 false:赠送不向收礼人收费。 */
  recipientCharged: false;
  /** 赠出权益不得再转赠。 */
  reGiftAllowed: false;
  /** 用户与用户 AI 同一会员记录同一开关。 */
  sameGiftForUserAndAi: true;
  /** 认领后到期 ISO;未认领/坏记录为 null 不垫数。 */
  resultingExpiresAt: string | null;
  /** 距认领截止毫秒;已过期为负,invalid 为 null。 */
  msUntilClaimDeadline: number | null;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function configProblems(config: GiftConfig): string[] {
  const problems: string[] = [];
  for (const [key, label] of [
    ['maxGiftDays', 'max-gift-days-bad'],
    ['maxGiftsPerGiver', 'max-gifts-per-giver-bad'],
    ['maxGiftsPerRecipient', 'max-gifts-per-recipient-bad'],
    ['maxBatchSize', 'max-batch-size-bad'],
  ] as const) {
    const v = config[key];
    if (v !== undefined && (!Number.isInteger(v) || v <= 0)) problems.push(label);
  }
  return problems;
}

function validate(
  gift: MembershipGift | null | undefined,
  config: GiftConfig,
): string[] {
  const problems: string[] = [...configProblems(config)];
  if (!gift) return [...problems, 'gift-missing'];
  if (!gift.giftId) problems.push('gift-id-empty');
  if (!MEMBERSHIP_GIFT_KINDS.includes(gift.kind)) problems.push(`kind-unknown:${gift.kind}`);
  if (!MEMBERSHIP_GIFT_REASONS.includes(gift.reason)) {
    problems.push(`reason-unknown:${gift.reason}`);
  }
  if (!MEMBERSHIP_GIFT_REQUESTERS.includes(gift.requester)) {
    problems.push(`requester-unknown:${gift.requester}`);
  }
  if (!gift.giverId) problems.push('giver-id-empty');
  if (!gift.recipientId) problems.push('recipient-id-empty');
  if (gift.giverId && gift.giverId === gift.recipientId) problems.push('self-gift');
  if (!MEMBERSHIP_TIERS.includes(gift.giftTier)) {
    problems.push(`gift-tier-unknown:${gift.giftTier}`);
  } else if (gift.giftTier === 'free') {
    problems.push('free-tier-not-giftable');
  }
  if (!Number.isInteger(gift.durationDays) || gift.durationDays <= 0) {
    problems.push('duration-days-bad');
  } else if (
    config.maxGiftDays !== undefined &&
    Number.isInteger(config.maxGiftDays) &&
    gift.durationDays > config.maxGiftDays
  ) {
    problems.push('duration-over-config-cap');
  }
  const issued = parseTime(gift.issuedAt);
  const deadline = parseTime(gift.claimDeadline);
  if (issued === null) problems.push('issued-at-bad');
  if (deadline === null) problems.push('claim-deadline-bad');
  else if (issued !== null && deadline <= issued) {
    problems.push('claim-deadline-not-after-issued');
  }
  if (gift.kind === 'user-gift' && !gift.paymentEvidenceRef) {
    problems.push('payment-evidence-missing');
  }
  const needsApproval =
    gift.kind !== 'user-gift' || gift.giftTier === 'high' || gift.requester === 'operator';
  if (needsApproval && !gift.approvalEvidenceRef) {
    problems.push('approval-evidence-missing');
  }
  if (gift.hasConsideration) problems.push('consideration-resale-forbidden');
  if (gift.giftOfGift) problems.push('gift-of-gift-forbidden');

  const claimed = parseTime(gift.claimedAt);
  if (gift.claimedAt != null) {
    if (claimed === null) problems.push('claimed-at-bad');
    if (!gift.claimEvidenceRef) problems.push('claim-evidence-missing');
    if (!gift.claimedBy) problems.push('claimed-by-missing');
    else if (
      gift.claimedBy !== gift.recipientId &&
      gift.claimedBy !== `${gift.recipientId}-ai`
    ) {
      problems.push('claimed-by-not-recipient');
    }
    if (claimed !== null && issued !== null && claimed < issued) {
      problems.push('claimed-before-issued');
    }
    if (claimed !== null && deadline !== null && claimed >= deadline) {
      problems.push('claimed-after-deadline');
    }
    if (
      gift.recipientTierAtClaim != null &&
      MEMBERSHIP_TIERS.includes(gift.recipientTierAtClaim) &&
      MEMBERSHIP_TIERS.includes(gift.giftTier) &&
      TIER_RANK[gift.recipientTierAtClaim] > TIER_RANK[gift.giftTier]
    ) {
      problems.push('claim-would-downgrade-recipient');
    }
    if (
      gift.recipientTierAtClaim != null &&
      !MEMBERSHIP_TIERS.includes(gift.recipientTierAtClaim)
    ) {
      problems.push(`recipient-tier-unknown:${gift.recipientTierAtClaim}`);
    }
    if (
      gift.recipientExpiresAtAtClaim != null &&
      parseTime(gift.recipientExpiresAtAtClaim) === null
    ) {
      problems.push('recipient-expires-at-bad');
    }
  }
  if (gift.revokedAt != null) {
    if (parseTime(gift.revokedAt) === null) problems.push('revoked-at-bad');
    if (!gift.revokeReason) problems.push('revoke-reason-missing');
    if (!gift.revokeEvidenceRef) problems.push('revoke-evidence-missing');
    if (gift.claimedAt != null) problems.push('revoked-after-claim');
  }
  if (gift.declinedAt != null) {
    if (parseTime(gift.declinedAt) === null) problems.push('declined-at-bad');
    if (!gift.declineEvidenceRef) problems.push('decline-evidence-missing');
    if (gift.claimedAt != null) problems.push('declined-after-claim');
  }
  if (gift.revokedAt != null && gift.declinedAt != null) {
    problems.push('revoked-and-declined');
  }
  return problems;
}

/**
 * 赠送判定(只读):待认领/已认领/过期未认领(恰到截止即失效)/
 * 已撤销/已拒绝逐态点名;坏记录 invalid 逐项点名。认领后到期
 * =认领+赠送时长,同档有现到期取较晚者不缩短已有权益。
 */
export function evaluateMembershipGift(
  gift: MembershipGift | null | undefined,
  nowAt: string,
  config: GiftConfig = {},
): GiftEvaluation {
  const now = parseTime(nowAt);
  const problems = validate(gift, config);
  if (now === null) problems.push('now-bad');

  const base = {
    giftId: gift?.giftId ?? '',
    giftTier: gift?.giftTier ?? ('free' as MembershipTier),
    durationDays: gift?.durationDays ?? 0,
    recipientCharged: false as const,
    reGiftAllowed: false as const,
    sameGiftForUserAndAi: true as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };

  if (problems.length > 0 || now === null || !gift) {
    return {
      ...base,
      state: 'invalid',
      resultingExpiresAt: null,
      msUntilClaimDeadline: null,
      problems,
    };
  }

  const deadline = parseTime(gift.claimDeadline) as number;
  const claimed = parseTime(gift.claimedAt);
  const revoked = parseTime(gift.revokedAt);
  const declined = parseTime(gift.declinedAt);

  let state: GiftState;
  if (claimed !== null && claimed <= now) state = 'claimed';
  else if (revoked !== null && revoked <= now) state = 'revoked';
  else if (declined !== null && declined <= now) state = 'declined';
  else if (now >= deadline) state = 'expired-unclaimed';
  else state = 'pending-claim';

  let resultingExpiresAt: string | null = null;
  if (state === 'claimed' && claimed !== null) {
    let expiry = claimed + gift.durationDays * 86_400_000;
    const existing = parseTime(gift.recipientExpiresAtAtClaim);
    if (
      existing !== null &&
      gift.recipientTierAtClaim === gift.giftTier &&
      existing > expiry
    ) {
      expiry = existing;
    }
    resultingExpiresAt = new Date(expiry).toISOString();
  }

  return {
    ...base,
    state,
    resultingExpiresAt,
    msUntilClaimDeadline: deadline - now,
    problems,
  };
}

export interface GiftActionResult {
  gift: MembershipGift;
  evaluation: GiftEvaluation;
  recipientCharged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function assertEnabled(config: GiftConfig): void {
  if (config.enabled !== true) {
    throw new Error('membership gift disabled (fail-closed)');
  }
}

/**
 * 赠出:开关关/未配置时长与赠送人上限/自赠/免费档/无支付或
 * 批准证据/有对价/转赠/认领窗坏/已达赠送人上限,一律抛。
 * 返回新记录,不真赠送开通、不向收礼人收费、金额不出现。
 */
export function issueMembershipGift(
  input: Omit<
    MembershipGift,
    | 'claimedAt'
    | 'claimEvidenceRef'
    | 'claimedBy'
    | 'recipientTierAtClaim'
    | 'recipientExpiresAtAtClaim'
    | 'revokedAt'
    | 'revokeReason'
    | 'revokeEvidenceRef'
    | 'declinedAt'
    | 'declineEvidenceRef'
  > & { priorGiftCountByGiver: number },
  config: GiftConfig = {},
): GiftActionResult {
  assertEnabled(config);
  if (config.maxGiftDays === undefined) {
    throw new Error('gift max days not configured (fail-closed)');
  }
  if (config.maxGiftsPerGiver === undefined) {
    throw new Error('gift max per giver not configured (fail-closed)');
  }
  const { priorGiftCountByGiver, ...rest } = input;
  if (!Number.isInteger(priorGiftCountByGiver) || priorGiftCountByGiver < 0) {
    throw new Error('gift prior count by giver bad');
  }
  if (priorGiftCountByGiver >= config.maxGiftsPerGiver) {
    throw new Error(
      `gift giver limit reached: ${priorGiftCountByGiver}/${config.maxGiftsPerGiver}`,
    );
  }
  const gift: MembershipGift = {
    ...rest,
    claimedAt: null,
    claimEvidenceRef: null,
    claimedBy: null,
    recipientTierAtClaim: null,
    recipientExpiresAtAtClaim: null,
    revokedAt: null,
    revokeReason: null,
    revokeEvidenceRef: null,
    declinedAt: null,
    declineEvidenceRef: null,
  };
  const problems = validate(gift, config);
  if (problems.length > 0) {
    throw new Error(`gift issue invalid: ${problems.join(',')}`);
  }
  return {
    gift,
    evaluation: evaluateMembershipGift(gift, gift.issuedAt, config),
    recipientCharged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 认领:须收礼人本人或其用户 AI+同意证据;未配置收礼人上限/
 * 已达上限/非待认领态(过期/已撤销/已拒绝/已认领/坏记录)/
 * 当前档高于赠送档会降档,一律抛并点名。返回新记录原记录不改。
 */
export function claimMembershipGift(
  gift: MembershipGift,
  input: {
    nowAt: string;
    claimedBy: string;
    claimEvidenceRef: string;
    recipientCurrentTier: MembershipTier;
    recipientCurrentExpiresAt?: string | null;
    /** 此前已认领赠送笔数,须如实报。 */
    priorClaimedCountByRecipient: number;
  },
  config: GiftConfig = {},
): GiftActionResult {
  assertEnabled(config);
  if (!input.claimEvidenceRef) {
    throw new Error('gift claim needs consent evidence ref');
  }
  if (config.maxGiftsPerRecipient === undefined) {
    throw new Error('gift max per recipient not configured (fail-closed)');
  }
  if (
    !Number.isInteger(input.priorClaimedCountByRecipient) ||
    input.priorClaimedCountByRecipient < 0
  ) {
    throw new Error('gift prior claimed count bad');
  }
  if (input.priorClaimedCountByRecipient >= config.maxGiftsPerRecipient) {
    throw new Error(
      `gift recipient limit reached: ${input.priorClaimedCountByRecipient}/${config.maxGiftsPerRecipient}`,
    );
  }
  const before = evaluateMembershipGift(gift, input.nowAt, config);
  if (before.state !== 'pending-claim') {
    throw new Error(
      `gift not claimable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipGift = {
    ...gift,
    claimedAt: input.nowAt,
    claimedBy: input.claimedBy,
    claimEvidenceRef: input.claimEvidenceRef,
    recipientTierAtClaim: input.recipientCurrentTier,
    recipientExpiresAtAtClaim: input.recipientCurrentExpiresAt ?? null,
  };
  const problems = validate(next, config);
  if (problems.length > 0) {
    throw new Error(`gift claim invalid: ${problems.join(',')}`);
  }
  return {
    gift: next,
    evaluation: evaluateMembershipGift(next, input.nowAt, config),
    recipientCharged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 撤销:仅未认领可撤销,须理由+证据;已认领抛走回滚/退费另账。 */
export function revokeMembershipGift(
  gift: MembershipGift,
  input: { nowAt: string; reason: string; evidenceRef: string },
  config: GiftConfig = {},
): GiftActionResult {
  assertEnabled(config);
  if (!input.reason || !input.evidenceRef) {
    throw new Error('gift revoke needs reason and evidence ref');
  }
  const before = evaluateMembershipGift(gift, input.nowAt, config);
  if (before.state === 'claimed') {
    throw new Error('gift already claimed: use rollback/refund ledger');
  }
  if (before.state !== 'pending-claim' && before.state !== 'expired-unclaimed') {
    throw new Error(
      `gift not revocable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipGift = {
    ...gift,
    revokedAt: input.nowAt,
    revokeReason: input.reason,
    revokeEvidenceRef: input.evidenceRef,
  };
  return {
    gift: next,
    evaluation: evaluateMembershipGift(next, input.nowAt, config),
    recipientCharged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 拒绝:收礼人本人或其用户 AI 拒绝,须证据;拒绝后不可再认领。 */
export function declineMembershipGift(
  gift: MembershipGift,
  input: { nowAt: string; declinedBy: string; evidenceRef: string },
  config: GiftConfig = {},
): GiftActionResult {
  assertEnabled(config);
  if (!input.evidenceRef) throw new Error('gift decline needs evidence ref');
  if (
    input.declinedBy !== gift.recipientId &&
    input.declinedBy !== `${gift.recipientId}-ai`
  ) {
    throw new Error('gift decline only by recipient');
  }
  const before = evaluateMembershipGift(gift, input.nowAt, config);
  if (before.state !== 'pending-claim') {
    throw new Error(
      `gift not declinable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipGift = {
    ...gift,
    declinedAt: input.nowAt,
    declineEvidenceRef: input.evidenceRef,
  };
  return {
    gift: next,
    evaluation: evaluateMembershipGift(next, input.nowAt, config),
    recipientCharged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function fingerprint(gifts: readonly MembershipGift[]): string {
  const canonical = gifts
    .map((g) => `${g.giftId}|${g.giverId}|${g.recipientId}|${g.giftTier}|${g.durationDays}`)
    .sort()
    .join(';');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface GiftBatchSummary {
  total: number;
  byState: Record<GiftState, number>;
  byTier: Partial<Record<MembershipTier, number>>;
  pendingClaimGiftIds: string[];
  expiredUnclaimedGiftIds: string[];
  invalidGiftIds: string[];
  fingerprint: string;
  /** 声明对版且非空且未超批上限才 true;空批恒不通过。 */
  passed: boolean;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 批量赠送汇总:逐状态/逐档计数+待认领/过期未认领/坏记录
 * 点名;声明总数/指纹与重算全等才 passed,改计划不改声明即
 * 对不上;重复赠送号抛防双计;空批恒不通过。
 */
export function summarizeMembershipGifts(
  gifts: readonly MembershipGift[],
  nowAt: string,
  declared: { total: number; fingerprint: string },
  config: GiftConfig = {},
): GiftBatchSummary {
  const ids = gifts.map((g) => g.giftId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('gift batch duplicate gift');
  }
  const byState: Record<GiftState, number> = {
    'pending-claim': 0,
    claimed: 0,
    'expired-unclaimed': 0,
    revoked: 0,
    declined: 0,
    invalid: 0,
  };
  const byTier: Partial<Record<MembershipTier, number>> = {};
  const pendingClaimGiftIds: string[] = [];
  const expiredUnclaimedGiftIds: string[] = [];
  const invalidGiftIds: string[] = [];
  for (const gift of gifts) {
    const ev = evaluateMembershipGift(gift, nowAt, config);
    byState[ev.state] += 1;
    byTier[gift.giftTier] = (byTier[gift.giftTier] ?? 0) + 1;
    if (ev.state === 'pending-claim') pendingClaimGiftIds.push(gift.giftId);
    if (ev.state === 'expired-unclaimed') expiredUnclaimedGiftIds.push(gift.giftId);
    if (ev.state === 'invalid') invalidGiftIds.push(gift.giftId);
  }
  const fp = fingerprint(gifts);
  const problems: string[] = [];
  if (gifts.length === 0) problems.push('gift-batch-empty');
  if (declared.total !== gifts.length) problems.push('declared-total-mismatch');
  if (declared.fingerprint !== fp) problems.push('declared-fingerprint-mismatch');
  if (
    config.maxBatchSize !== undefined &&
    Number.isInteger(config.maxBatchSize) &&
    gifts.length > config.maxBatchSize
  ) {
    problems.push('gift-batch-over-limit');
  }
  if (invalidGiftIds.length > 0) problems.push('gift-batch-has-invalid');
  return {
    total: gifts.length,
    byState,
    byTier,
    pendingClaimGiftIds,
    expiredUnclaimedGiftIds,
    invalidGiftIds,
    fingerprint: fp,
    passed: problems.length === 0 && gifts.length > 0,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 批量指纹计算(供声明方对版;FNV-1a 轻哈希不冒充签名)。 */
export function membershipGiftBatchFingerprint(
  gifts: readonly MembershipGift[],
): string {
  return fingerprint(gifts);
}
