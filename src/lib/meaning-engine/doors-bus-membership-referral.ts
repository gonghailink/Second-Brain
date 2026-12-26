// 意义引擎总线会员推荐片 · 新功能(liudi-new-s6w106-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员推荐口径模型,不真收费、不真发奖、不真开通、不碰 D1、
//   不部署。推荐判定备齐≠已真推荐≠已转化≠已发奖≠已收费≠
//   已送达,金额不出现不计算,price=null。
// - 与邀请/赠送/认领片分工:邀请管谁邀谁接受即双方得奖,赠送管
//   新赠权益,认领管待认领权益被谁认走;本片管「推荐归因与延迟
//   兑奖」本身——被推荐人先归因、后真转化(成为付费会员)推荐人
//   才有奖,且须过兑奖等待期防退费套奖。只许一级直推,多级分销
//   恒挡;推荐名额不得有对价买卖。
// - 推荐人门:须付费档(entry/mid/high)+资格证据,免费档推荐恒挡;
//   自推恒挡;被推荐人归因时已是付费会员冒充新用户恒挡;平台/
//   运营推荐须指挥官批准证据。
// - 归因唯一:同一被推荐人只许首个有效归因(首触),同批多推荐人
//   抢同一被推荐人逐件点名不双计;归因凭证只存 64 位摘要,原文
//   推荐码不进账,摘要复用逐件点名;归因须在转化之前且在归因窗
//   内,窗外归因/转化早于归因恒挡。
// - 转化与兑奖:转化须证据(成为付费会员的引用,不记金额);未转化
//   不发奖明标 pending-conversion;转化后须过兑奖等待期(配置注入
//   天数,未配置不兑奖 fail-closed)才 vested;等待期内退费/撤销
//   转化判 clawback 奖收回,已兑奖后退费同样判 clawback 逐件
//   点名不悄悄保留。兑奖只许推荐人本人或其用户 AI(同一权限同
//   一开关)认领,他人代领恒挡,运营代领须批准+推荐人同意双齐。
// - 奖励不降档不缩短:奖励档不得高于推荐人档之上两档,推荐人当前
//   档高于奖励档兑奖恒挡不降档;同档到期取现到期与兑奖+时长较
//   晚者。高级档奖励须指挥官批准。奖励时长/每推荐人推荐数/每
//   推荐人兑奖数上限配置注入不写死,未配置不开推荐。
// - 声明总数/逐档数/指纹重算全等,空批恒不通过,单批超上限挡下
//   分批,重复不双计。指纹为 FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

const TIER_RANK: Record<MembershipTier, number> = { free: 0, entry: 1, mid: 2, high: 3 };

/** 推荐渠道登记:渠道外不自创。 */
export const MEMBERSHIP_REFERRAL_CHANNELS = [
  'user-referral',
  'platform-campaign',
  'operator-referral',
] as const;
export type MembershipReferralChannel = (typeof MEMBERSHIP_REFERRAL_CHANNELS)[number];

/** 兑奖发起方登记:本人/用户 AI 同一权限;运营代领须批准+推荐人同意。 */
export const MEMBERSHIP_REFERRAL_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipReferralRequester = (typeof MEMBERSHIP_REFERRAL_REQUESTERS)[number];

/** 一笔会员推荐:只记档位/时长/归因转化兑奖时刻/证据引用,不记金额不记推荐码原文。 */
export interface MembershipReferral {
  referralId: string;
  channel: MembershipReferralChannel;
  /** 推荐人:须付费档。 */
  referrerUserId: string;
  referrerTier: MembershipTier;
  /** 被推荐人:不得与推荐人同人,归因时不得已是付费会员。 */
  refereeUserId: string;
  refereeAlreadyPaidAtAttribution?: boolean;
  /** 推荐层级:只许 1 级直推,多级恒挡。 */
  referralLevel: number;
  /** 推荐人奖励档;免费档奖励不发。 */
  rewardTier: MembershipTier;
  rewardDays: number;
  /** 归因时刻 ISO:首触归因,须早于转化。 */
  attributedAt: string;
  /** 归因窗截止 ISO:转化须在此之前才算本推荐转化。 */
  attributionDeadline: string;
  eligibilityEvidenceRef?: string | null;
  /** 归因凭证摘要:64 位十六进制,原文不进账。 */
  referralCodeDigest?: string | null;
  rawReferralCode?: string | null;
  /** 有对价=买卖推荐名额,恒挡。 */
  hasConsideration?: boolean;
  /** 转化时刻 ISO:被推荐人成为付费会员,须带转化证据。 */
  convertedAt?: string | null;
  conversionEvidenceRef?: string | null;
  /** 退费/撤销转化时刻 ISO:出现即奖收回 clawback。 */
  refundedAt?: string | null;
  refundEvidenceRef?: string | null;
  /** 兑奖认领时刻 ISO:须过等待期,带认领人/同意/幂等键。 */
  claimedAt?: string | null;
  claimedBy?: string | null;
  requester?: MembershipReferralRequester | null;
  consentEvidenceRef?: string | null;
  approvalEvidenceRef?: string | null;
  idempotencyKey?: string | null;
  /** 推荐人兑奖时当前档;高于奖励档恒挡不降档。 */
  referrerTierAtClaim?: MembershipTier | null;
  referrerExpiresAtAtClaim?: string | null;
  /** 撤销推荐时刻 ISO;须理由+证据,已兑奖不可撤销走 clawback。 */
  revokedAt?: string | null;
  revokeReason?: string | null;
  revokeEvidenceRef?: string | null;
}

export interface ReferralConfig {
  /** 兑奖等待期天数(配置注入):未配置不兑奖。 */
  vestingWaitDays?: number;
  maxRewardDays?: number;
  maxReferralsPerReferrer?: number;
  maxClaimsPerReferrer?: number;
  maxBatchSize?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,兑奖断言抛。 */
  enabled?: boolean;
}

export type ReferralState =
  | 'pending-conversion' // 已归因未转化,不发奖
  | 'attribution-expired' // 归因窗过期未转化,失效
  | 'vesting' // 已转化等待期内,未兑奖
  | 'vested-unclaimed' // 等待期满可兑奖未认领
  | 'claimed' // 已兑奖(模型判定,≠真发奖)
  | 'clawback' // 退费/撤销转化,奖收回
  | 'revoked'
  | 'invalid';

export interface ReferralVerdict {
  referralId: string;
  state: ReferralState;
  /** 最早可兑奖时刻 ISO(仅已转化未退费有值)。 */
  vestingReadyAt: string | null;
  rewardExpiresAt: string | null;
  blockers: string[];
}

export interface ReferralSummary {
  total: number;
  byState: Record<ReferralState, number>;
  byTier: Record<MembershipTier, number>;
  reusedDigestReferralIds: string[];
  duplicateIdempotencyReferralIds: string[];
  /** 同一被推荐人多推荐人抢归因逐件点名(首触唯一)。 */
  contestedRefereeReferralIds: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  localUnpushed: true;
}

const DAY_MS = 86_400_000;
const DIGEST_RE = /^[0-9a-f]{64}$/i;

function parseIso(value: string | null | undefined, field: string): number | null {
  if (value === null || value === undefined) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`bad iso ${field}: ${value}`);
  return ms;
}
function requireText(v: string | null | undefined): boolean {
  return typeof v === 'string' && v.trim().length > 0;
}

function validateReferral(r: MembershipReferral): void {
  if (!requireText(r.referralId)) throw new Error('referralId required');
  if (!MEMBERSHIP_REFERRAL_CHANNELS.includes(r.channel)) throw new Error(`unknown referral channel: ${r.channel}`);
  if (!requireText(r.referrerUserId)) throw new Error('referrerUserId required');
  if (!requireText(r.refereeUserId)) throw new Error('refereeUserId required');
  if (!MEMBERSHIP_TIERS.includes(r.referrerTier)) throw new Error(`unknown referrer tier: ${r.referrerTier}`);
  if (!MEMBERSHIP_TIERS.includes(r.rewardTier)) throw new Error(`unknown reward tier: ${r.rewardTier}`);
  if (!Number.isInteger(r.referralLevel) || r.referralLevel <= 0) throw new Error('referralLevel must be positive integer');
  if (!Number.isInteger(r.rewardDays) || r.rewardDays <= 0) throw new Error('rewardDays must be positive integer');
  const attributed = parseIso(r.attributedAt, 'attributedAt');
  const deadline = parseIso(r.attributionDeadline, 'attributionDeadline');
  if (attributed === null || deadline === null) throw new Error('attributedAt/attributionDeadline required');
  if (deadline <= attributed) throw new Error('attributionDeadline must be after attributedAt');
  parseIso(r.convertedAt, 'convertedAt');
  parseIso(r.refundedAt, 'refundedAt');
  parseIso(r.claimedAt, 'claimedAt');
  parseIso(r.referrerExpiresAtAtClaim, 'referrerExpiresAtAtClaim');
  parseIso(r.revokedAt, 'revokedAt');
  if (r.requester != null && !MEMBERSHIP_REFERRAL_REQUESTERS.includes(r.requester)) {
    throw new Error(`unknown referral requester: ${r.requester}`);
  }
  if (r.referrerTierAtClaim != null && !MEMBERSHIP_TIERS.includes(r.referrerTierAtClaim)) {
    throw new Error(`unknown referrer tier at claim: ${r.referrerTierAtClaim}`);
  }
}

function validateConfig(config: ReferralConfig): void {
  for (const [name, value] of [
    ['vestingWaitDays', config.vestingWaitDays],
    ['maxRewardDays', config.maxRewardDays],
    ['maxReferralsPerReferrer', config.maxReferralsPerReferrer],
    ['maxClaimsPerReferrer', config.maxClaimsPerReferrer],
    ['maxBatchSize', config.maxBatchSize],
  ] as const) {
    if (value !== undefined && (!Number.isInteger(value) || value < 0 || (name !== 'vestingWaitDays' && value === 0))) {
      throw new Error(`${name} must be positive integer`);
    }
  }
}

/** 单笔推荐判定:只读判读,关着照常出数但 passed 恒 false。 */
export function judgeMembershipReferral(
  r: MembershipReferral,
  nowIso: string,
  config: ReferralConfig = {},
): ReferralVerdict {
  validateReferral(r);
  validateConfig(config);
  const now = parseIso(nowIso, 'now');
  if (now === null) throw new Error('now required');
  const attributed = Date.parse(r.attributedAt);
  const deadline = Date.parse(r.attributionDeadline);
  const convertedAt = parseIso(r.convertedAt, 'convertedAt');
  const refundedAt = parseIso(r.refundedAt, 'refundedAt');
  const claimedAt = parseIso(r.claimedAt, 'claimedAt');
  const revokedAt = parseIso(r.revokedAt, 'revokedAt');

  const blockers: string[] = [];
  if (r.referrerUserId === r.refereeUserId) blockers.push('self-referral-blocked');
  if (r.referrerTier === 'free') blockers.push('free-referrer-blocked');
  if (r.refereeAlreadyPaidAtAttribution) blockers.push('referee-already-paid-blocked');
  if (r.referralLevel !== 1) blockers.push('multi-level-referral-blocked');
  if (r.rewardTier === 'free') blockers.push('free-reward-not-issued');
  if (TIER_RANK[r.rewardTier] > TIER_RANK[r.referrerTier] + 1) blockers.push('reward-tier-too-far-above-referrer');
  if (r.hasConsideration) blockers.push('consideration-resale-blocked');
  if (!requireText(r.eligibilityEvidenceRef)) blockers.push('eligibility-evidence-missing');
  if (requireText(r.rawReferralCode)) blockers.push('raw-referral-code-in-ledger');
  if (!requireText(r.referralCodeDigest) || !DIGEST_RE.test(r.referralCodeDigest as string)) {
    blockers.push('referral-code-digest-missing-or-bad');
  }
  if (config.vestingWaitDays === undefined) blockers.push('vesting-wait-unconfigured');
  if (config.maxRewardDays === undefined) blockers.push('max-reward-days-unconfigured');
  else if (r.rewardDays > config.maxRewardDays) blockers.push('reward-over-cap');
  if (config.maxReferralsPerReferrer === undefined) blockers.push('max-referrals-per-referrer-unconfigured');
  if (config.maxClaimsPerReferrer === undefined) blockers.push('max-claims-per-referrer-unconfigured');
  if (r.channel !== 'user-referral' && !requireText(r.approvalEvidenceRef)) {
    blockers.push('platform-operator-referral-approval-missing');
  }
  if (r.rewardTier === 'high' && !requireText(r.approvalEvidenceRef)) blockers.push('high-tier-approval-missing');
  if (revokedAt !== null && (!requireText(r.revokeReason) || !requireText(r.revokeEvidenceRef))) {
    blockers.push('revoke-reason-evidence-missing');
  }
  if (claimedAt !== null && revokedAt !== null) blockers.push('claimed-and-revoked-contradiction');

  let vestingReadyAt: string | null = null;
  if (convertedAt !== null) {
    if (!requireText(r.conversionEvidenceRef)) blockers.push('conversion-evidence-missing');
    if (convertedAt < attributed) blockers.push('converted-before-attribution');
    if (convertedAt >= deadline) blockers.push('converted-after-attribution-deadline');
    if (convertedAt > now) blockers.push('converted-in-future');
    if (config.vestingWaitDays !== undefined) {
      vestingReadyAt = new Date(convertedAt + config.vestingWaitDays * DAY_MS).toISOString();
    }
  }
  if (refundedAt !== null) {
    if (convertedAt === null) blockers.push('refund-without-conversion');
    else if (refundedAt < convertedAt) blockers.push('refund-before-conversion');
    if (!requireText(r.refundEvidenceRef)) blockers.push('refund-evidence-missing');
  }

  let rewardExpiresAt: string | null = null;
  if (claimedAt !== null) {
    if (convertedAt === null) blockers.push('claim-without-conversion');
    if (refundedAt !== null) blockers.push('claim-after-refund-clawback');
    if (vestingReadyAt !== null && claimedAt < Date.parse(vestingReadyAt)) blockers.push('claim-before-vesting');
    if (claimedAt > now) blockers.push('claimed-in-future');
    if (!requireText(r.claimedBy)) blockers.push('claimed-by-missing');
    else if (r.claimedBy !== r.referrerUserId && r.claimedBy !== `${r.referrerUserId}:ai`) {
      blockers.push('claimed-by-other-blocked');
    }
    if (!r.requester) blockers.push('requester-missing');
    if (r.requester === 'operator' && !requireText(r.approvalEvidenceRef)) blockers.push('operator-claim-approval-missing');
    if (!requireText(r.consentEvidenceRef)) blockers.push('consent-evidence-missing');
    if (!requireText(r.idempotencyKey)) blockers.push('idempotency-key-missing');
    const currentTier = r.referrerTierAtClaim ?? null;
    if (currentTier === null) blockers.push('referrer-tier-missing');
    else if (TIER_RANK[currentTier] > TIER_RANK[r.rewardTier]) blockers.push('would-downgrade-blocked');
    else {
      const rewardExpiry = claimedAt + r.rewardDays * DAY_MS;
      const currentExpiry = parseIso(r.referrerExpiresAtAtClaim, 'referrerExpiresAtAtClaim');
      const effective =
        currentTier === r.rewardTier && currentExpiry !== null
          ? Math.max(currentExpiry, rewardExpiry)
          : rewardExpiry;
      rewardExpiresAt = new Date(effective).toISOString();
    }
  }

  let state: ReferralState;
  if (blockers.length > 0) state = 'invalid';
  else if (refundedAt !== null) state = 'clawback';
  else if (claimedAt !== null) state = 'claimed';
  else if (revokedAt !== null) state = 'revoked';
  else if (convertedAt === null) state = now >= deadline ? 'attribution-expired' : 'pending-conversion';
  else if (vestingReadyAt !== null && now < Date.parse(vestingReadyAt)) state = 'vesting';
  else state = 'vested-unclaimed';
  if (state !== 'claimed') rewardExpiresAt = null;
  if (refundedAt !== null) vestingReadyAt = null;

  return { referralId: r.referralId, state, vestingReadyAt, rewardExpiresAt, blockers };
}

function fingerprintOf(referrals: MembershipReferral[]): string {
  const canonical = [...referrals]
    .sort((a, b) => a.referralId.localeCompare(b.referralId))
    .map((r) => `${r.referralId}|${r.channel}|${r.referrerUserId}|${r.refereeUserId}|${r.rewardTier}|${r.rewardDays}|${r.attributedAt}|${r.convertedAt ?? ''}|${r.claimedAt ?? ''}`)
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface ReferralBatchDeclaration {
  declaredTotal: number;
  declaredByTier: Record<MembershipTier, number>;
  declaredFingerprint: string;
}

/** 批量推荐汇总:声明对版+摘要/幂等防重+归因抢占+双上限,空批恒不通过。 */
export function summarizeMembershipReferrals(
  referrals: MembershipReferral[],
  nowIso: string,
  config: ReferralConfig = {},
  declaration?: ReferralBatchDeclaration,
): ReferralSummary {
  validateConfig(config);
  const seen = new Set<string>();
  for (const r of referrals) {
    validateReferral(r);
    if (seen.has(r.referralId)) throw new Error(`duplicate referralId: ${r.referralId}`);
    seen.add(r.referralId);
  }
  const byState: Record<ReferralState, number> = {
    'pending-conversion': 0, 'attribution-expired': 0, vesting: 0, 'vested-unclaimed': 0,
    claimed: 0, clawback: 0, revoked: 0, invalid: 0,
  };
  const byTier: Record<MembershipTier, number> = { free: 0, entry: 0, mid: 0, high: 0 };
  const digestOwners = new Map<string, string[]>();
  const idempotencyOwners = new Map<string, string[]>();
  const refereeOwners = new Map<string, string[]>();
  const referralsPerReferrer = new Map<string, number>();
  const claimsPerReferrer = new Map<string, number>();
  for (const r of referrals) {
    const verdict = judgeMembershipReferral(r, nowIso, config);
    byState[verdict.state] += 1;
    byTier[r.rewardTier] += 1;
    if (requireText(r.referralCodeDigest)) {
      const key = (r.referralCodeDigest as string).toLowerCase();
      digestOwners.set(key, [...(digestOwners.get(key) ?? []), r.referralId]);
    }
    if (requireText(r.idempotencyKey)) {
      const key = r.idempotencyKey as string;
      idempotencyOwners.set(key, [...(idempotencyOwners.get(key) ?? []), r.referralId]);
    }
    refereeOwners.set(r.refereeUserId, [...(refereeOwners.get(r.refereeUserId) ?? []), r.referralId]);
    referralsPerReferrer.set(r.referrerUserId, (referralsPerReferrer.get(r.referrerUserId) ?? 0) + 1);
    if (verdict.state === 'claimed') {
      claimsPerReferrer.set(r.referrerUserId, (claimsPerReferrer.get(r.referrerUserId) ?? 0) + 1);
    }
  }
  const dup = (m: Map<string, string[]>) => [...m.values()].filter((ids) => ids.length > 1).flat().sort();
  const reusedDigestReferralIds = dup(digestOwners);
  const duplicateIdempotencyReferralIds = dup(idempotencyOwners);
  const contestedRefereeReferralIds = dup(refereeOwners);
  const overReferralCap =
    config.maxReferralsPerReferrer !== undefined &&
    [...referralsPerReferrer.values()].some((n) => n > (config.maxReferralsPerReferrer as number));
  const overClaimCap =
    config.maxClaimsPerReferrer !== undefined &&
    [...claimsPerReferrer.values()].some((n) => n > (config.maxClaimsPerReferrer as number));
  const fingerprint = fingerprintOf(referrals);
  const declarationOk =
    declaration === undefined ||
    (declaration.declaredTotal === referrals.length &&
      MEMBERSHIP_TIERS.every((tier) => declaration.declaredByTier[tier] === byTier[tier]) &&
      declaration.declaredFingerprint === fingerprint);
  const passed =
    config.enabled === true &&
    referrals.length > 0 &&
    (config.maxBatchSize === undefined || referrals.length <= config.maxBatchSize) &&
    byState.invalid === 0 &&
    reusedDigestReferralIds.length === 0 &&
    duplicateIdempotencyReferralIds.length === 0 &&
    contestedRefereeReferralIds.length === 0 &&
    !overReferralCap && !overClaimCap && declarationOk;
  return {
    total: referrals.length, byState, byTier,
    reusedDigestReferralIds, duplicateIdempotencyReferralIds, contestedRefereeReferralIds,
    fingerprint, passed,
    delivered: false, accepted: false, price: null, chainClosed: false, localUnpushed: true,
  };
}

/** 兑奖动作门:默认关抛;开着也须 vested-unclaimed 才许认领。 */
export function assertReferralClaimAllowed(
  r: MembershipReferral,
  nowIso: string,
  config: ReferralConfig = {},
): void {
  if (config.enabled !== true) throw new Error('membership referral disabled (default off)');
  const verdict = judgeMembershipReferral(r, nowIso, config);
  if (verdict.state !== 'vested-unclaimed') {
    throw new Error(`referral not claimable: state=${verdict.state} blockers=${verdict.blockers.join(',')}`);
  }
}
