// 意义引擎总线会员认领片 · 新功能(liudi-new-s6w104-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员认领口径模型,不真收费、不真开通、不碰 D1、不部署。
//   认领判定备齐≠已真认领开通≠已收费≠已送达,金额不出现不计算,
//   price=null。
// - 与赠送/优惠券/试用片分工:赠送管一笔新赠权益从赠送人到收礼人,
//   优惠管折扣率,试用管试用期;本片管「一份待认领权益被谁、在什么
//   窗口、凭什么资格认走」本身——认领码/邀请/补偿/活动权益统一走
//   本账,不各开一套认领。认领不是购买,不得有对价;认领不是转赠,
//   认走的权益不得再拿来认领第二份。
// - 认领人门:只许权益指定人本人或其用户 AI(同一权限同一开关,
//   不另开 AI 行)认领,他人代认恒挡;运营代认须批准证据且仍须
//   指定人同意证据双齐,运营不能替用户点头。认领须同意证据,
//   不悄悄开通;资格证据(邀请/活动/补偿依据)必填。
// - 认领凭证只存摘要:claimCodeDigest 须 64 位十六进制,原文认领码
//   不进账(出现 rawClaimCode 恒挡),摘要复用跨权益逐件点名防一码
//   多认;同一权益只许认领一次,重复认领/幂等键重复恒挡。
// - 窗口与状态:认领窗未开始/过期(恰到截止即过期)恒挡;已撤销/
//   已拒绝/已过期权益不可认领;认领时刻不得早于权益发出、不得
//   在未来。撤销/拒绝与认领同存判矛盾恒挡。
// - 不降档不缩短:认领人当前档高于权益档认领恒挡,不悄悄降档;
//   同档认领到期取现到期与认领+时长较晚者;升档认领到期为认领
//   +时长。免费档权益不认领(免费本就可用,认了是垫数)。
// - 上限配置注入不写死:认领时长上限/每人认领笔数上限未配置不
//   认领(fail-closed,不垫不限额)。高级档认领须指挥官批准证据。
// - 声明总数/逐档数/指纹重算全等,空批恒不通过,单批超上限挡下
//   分批,重复不双计。指纹为 FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

const TIER_RANK: Record<MembershipTier, number> = {
  free: 0,
  entry: 1,
  mid: 2,
  high: 3,
};

/** 待认领权益来源登记:来源外不自创。 */
export const MEMBERSHIP_CLAIM_SOURCES = [
  'gift',
  'invite',
  'promotion',
  'compensation',
  'operator-correction',
] as const;
export type MembershipClaimSource = (typeof MEMBERSHIP_CLAIM_SOURCES)[number];

/** 认领发起方登记:本人/用户 AI 同一权限;运营代认须批准+指定人同意。 */
export const MEMBERSHIP_CLAIM_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipClaimRequester = (typeof MEMBERSHIP_CLAIM_REQUESTERS)[number];

/** 一份待认领权益及其认领记录:只记档位/时长/窗口/证据引用,不记金额不记认领码原文。 */
export interface MembershipClaim {
  claimId: string;
  source: MembershipClaimSource;
  /** 权益指定人:只许本人或其用户 AI 认领。 */
  designatedUserId: string;
  /** 权益档;免费档不认领。 */
  claimTier: MembershipTier;
  /** 权益时长天数:正整数,不超配置上限。 */
  durationDays: number;
  /** 权益发出时刻 ISO。 */
  issuedAt: string;
  /** 认领窗开始 ISO。 */
  claimWindowStart: string;
  /** 认领截止 ISO;恰到截止未认领即过期。 */
  claimDeadline: string;
  /** 资格证据引用(邀请/活动/补偿依据):必填。 */
  eligibilityEvidenceRef?: string | null;
  /** 认领凭证摘要:64 位十六进制,原文不进账。 */
  claimCodeDigest?: string | null;
  /** 认领码原文:出现恒挡,凭证原文不进账。 */
  rawClaimCode?: string | null;
  /** 有对价=买卖,恒挡;认领不得有对价。 */
  hasConsideration?: boolean;
  /** 本权益本身是认领来的权益再拿来认领,恒挡防连环。 */
  claimOfClaim?: boolean;
  /** 认领时刻 ISO;须同时带认领人/同意证据/幂等键。 */
  claimedAt?: string | null;
  /** 认领人:须为指定人本人或其用户 AI 标识。 */
  claimedBy?: string | null;
  requester?: MembershipClaimRequester | null;
  /** 指定人同意证据引用:认领必填,运营代认也不能免。 */
  consentEvidenceRef?: string | null;
  /** 运营代认/高级档认领批准证据引用。 */
  approvalEvidenceRef?: string | null;
  /** 幂等键:认领必填,全账唯一防重复认领。 */
  idempotencyKey?: string | null;
  /** 认领人认领时当前档;高于权益档认领恒挡不降档。 */
  claimerTierAtClaim?: MembershipTier | null;
  /** 认领人认领时现到期 ISO(同档续期取较晚者);无则 null。 */
  claimerExpiresAtAtClaim?: string | null;
  /** 撤销时刻 ISO;已撤销不可认领,须理由+证据。 */
  revokedAt?: string | null;
  revokeReason?: string | null;
  revokeEvidenceRef?: string | null;
  /** 拒绝时刻 ISO;指定人拒绝后不可再认领。 */
  declinedAt?: string | null;
  declineEvidenceRef?: string | null;
}

export interface ClaimConfig {
  /** 认领时长上限天数(配置注入不写死):未配置不认领。 */
  maxClaimDays?: number;
  /** 每人认领笔数上限(配置注入):未配置不认领。 */
  maxClaimsPerUser?: number;
  /** 单批上限(可配);超限挡下分批。 */
  maxBatchSize?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,认领/撤销/拒绝抛。 */
  enabled?: boolean;
}

export type ClaimState =
  | 'pending-claim' // 待认领,未生效
  | 'claimed' // 已认领生效(模型判定,≠真开通)
  | 'expired-unclaimed' // 认领窗过期未认领,失效不自动开通
  | 'not-yet-open' // 认领窗未开始
  | 'revoked' // 已撤销
  | 'declined' // 指定人已拒绝
  | 'invalid'; // 记录坏,fail-closed

export interface ClaimVerdict {
  claimId: string;
  state: ClaimState;
  /** 认领后到期 ISO(仅 claimed 有值):同档取较晚者,升档为认领+时长。 */
  effectiveExpiresAt: string | null;
  blockers: string[];
}

export interface ClaimSummary {
  total: number;
  byState: Record<ClaimState, number>;
  byTier: Record<MembershipTier, number>;
  /** 摘要复用跨权益逐件点名(一码多认)。 */
  reusedDigestClaimIds: string[];
  /** 幂等键重复逐件点名。 */
  duplicateIdempotencyClaimIds: string[];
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

function requireText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateClaim(claim: MembershipClaim): void {
  if (!requireText(claim.claimId)) throw new Error('claimId required');
  if (!MEMBERSHIP_CLAIM_SOURCES.includes(claim.source)) {
    throw new Error(`unknown claim source: ${claim.source}`);
  }
  if (!requireText(claim.designatedUserId)) throw new Error('designatedUserId required');
  if (!MEMBERSHIP_TIERS.includes(claim.claimTier)) {
    throw new Error(`unknown claim tier: ${claim.claimTier}`);
  }
  if (!Number.isInteger(claim.durationDays) || claim.durationDays <= 0) {
    throw new Error('durationDays must be positive integer');
  }
  const issued = parseIso(claim.issuedAt, 'issuedAt');
  const start = parseIso(claim.claimWindowStart, 'claimWindowStart');
  const deadline = parseIso(claim.claimDeadline, 'claimDeadline');
  if (issued === null || start === null || deadline === null) {
    throw new Error('issuedAt/claimWindowStart/claimDeadline required');
  }
  if (start < issued) throw new Error('claimWindowStart before issuedAt');
  if (deadline <= start) throw new Error('claimDeadline must be after claimWindowStart');
  parseIso(claim.claimedAt, 'claimedAt');
  parseIso(claim.claimerExpiresAtAtClaim, 'claimerExpiresAtAtClaim');
  parseIso(claim.revokedAt, 'revokedAt');
  parseIso(claim.declinedAt, 'declinedAt');
  if (
    claim.requester !== null &&
    claim.requester !== undefined &&
    !MEMBERSHIP_CLAIM_REQUESTERS.includes(claim.requester)
  ) {
    throw new Error(`unknown claim requester: ${claim.requester}`);
  }
  if (
    claim.claimerTierAtClaim !== null &&
    claim.claimerTierAtClaim !== undefined &&
    !MEMBERSHIP_TIERS.includes(claim.claimerTierAtClaim)
  ) {
    throw new Error(`unknown claimer tier: ${claim.claimerTierAtClaim}`);
  }
}

function validateConfig(config: ClaimConfig): void {
  for (const [name, value] of [
    ['maxClaimDays', config.maxClaimDays],
    ['maxClaimsPerUser', config.maxClaimsPerUser],
    ['maxBatchSize', config.maxBatchSize],
  ] as const) {
    if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
      throw new Error(`${name} must be positive integer`);
    }
  }
}

/** 单份权益认领判定:只读判读,关着照常出数但 passed 恒 false。 */
export function judgeMembershipClaim(
  claim: MembershipClaim,
  nowIso: string,
  config: ClaimConfig = {},
): ClaimVerdict {
  validateClaim(claim);
  validateConfig(config);
  const now = parseIso(nowIso, 'now');
  if (now === null) throw new Error('now required');
  const issued = Date.parse(claim.issuedAt);
  const start = Date.parse(claim.claimWindowStart);
  const deadline = Date.parse(claim.claimDeadline);
  const claimedAt = parseIso(claim.claimedAt, 'claimedAt');
  const revokedAt = parseIso(claim.revokedAt, 'revokedAt');
  const declinedAt = parseIso(claim.declinedAt, 'declinedAt');

  const blockers: string[] = [];
  if (claim.claimTier === 'free') blockers.push('free-tier-not-claimable');
  if (claim.hasConsideration) blockers.push('consideration-resale-blocked');
  if (claim.claimOfClaim) blockers.push('claim-of-claim-blocked');
  if (!requireText(claim.eligibilityEvidenceRef)) blockers.push('eligibility-evidence-missing');
  if (requireText(claim.rawClaimCode)) blockers.push('raw-claim-code-in-ledger');
  if (!requireText(claim.claimCodeDigest) || !DIGEST_RE.test(claim.claimCodeDigest as string)) {
    blockers.push('claim-code-digest-missing-or-bad');
  }
  if (config.maxClaimDays === undefined) blockers.push('max-claim-days-unconfigured');
  else if (claim.durationDays > config.maxClaimDays) blockers.push('duration-over-cap');
  if (config.maxClaimsPerUser === undefined) blockers.push('max-claims-per-user-unconfigured');
  if (claim.claimTier === 'high' && !requireText(claim.approvalEvidenceRef)) {
    blockers.push('high-tier-approval-missing');
  }
  if (revokedAt !== null && (!requireText(claim.revokeReason) || !requireText(claim.revokeEvidenceRef))) {
    blockers.push('revoke-reason-evidence-missing');
  }
  if (declinedAt !== null && !requireText(claim.declineEvidenceRef)) {
    blockers.push('decline-evidence-missing');
  }
  if (claimedAt !== null && (revokedAt !== null || declinedAt !== null)) {
    blockers.push('claimed-and-revoked-or-declined-contradiction');
  }

  let effectiveExpiresAt: string | null = null;
  if (claimedAt !== null) {
    if (claimedAt < issued) blockers.push('claimed-before-issued');
    if (claimedAt < start) blockers.push('claimed-before-window');
    if (claimedAt >= deadline) blockers.push('claimed-after-deadline');
    if (claimedAt > now) blockers.push('claimed-in-future');
    if (!requireText(claim.claimedBy)) blockers.push('claimed-by-missing');
    else if (
      claim.claimedBy !== claim.designatedUserId &&
      claim.claimedBy !== `${claim.designatedUserId}:ai`
    ) {
      blockers.push('claimed-by-other-blocked');
    }
    if (!claim.requester) blockers.push('requester-missing');
    if (claim.requester === 'operator' && !requireText(claim.approvalEvidenceRef)) {
      blockers.push('operator-claim-approval-missing');
    }
    if (!requireText(claim.consentEvidenceRef)) blockers.push('consent-evidence-missing');
    if (!requireText(claim.idempotencyKey)) blockers.push('idempotency-key-missing');
    const currentTier = claim.claimerTierAtClaim ?? null;
    if (currentTier === null) blockers.push('claimer-tier-missing');
    else if (TIER_RANK[currentTier] > TIER_RANK[claim.claimTier]) {
      blockers.push('would-downgrade-blocked');
    } else {
      const claimExpiry = claimedAt + claim.durationDays * DAY_MS;
      const currentExpiry = parseIso(claim.claimerExpiresAtAtClaim, 'claimerExpiresAtAtClaim');
      const effective =
        currentTier === claim.claimTier && currentExpiry !== null
          ? Math.max(currentExpiry, claimExpiry)
          : claimExpiry;
      effectiveExpiresAt = new Date(effective).toISOString();
    }
  }

  let state: ClaimState;
  if (blockers.length > 0) state = 'invalid';
  else if (claimedAt !== null) state = 'claimed';
  else if (revokedAt !== null) state = 'revoked';
  else if (declinedAt !== null) state = 'declined';
  else if (now < start) state = 'not-yet-open';
  else if (now >= deadline) state = 'expired-unclaimed';
  else state = 'pending-claim';
  if (state !== 'claimed') effectiveExpiresAt = null;

  return { claimId: claim.claimId, state, effectiveExpiresAt, blockers };
}

function fingerprintOf(claims: MembershipClaim[]): string {
  const canonical = [...claims]
    .sort((a, b) => a.claimId.localeCompare(b.claimId))
    .map(
      (c) =>
        `${c.claimId}|${c.source}|${c.designatedUserId}|${c.claimTier}|${c.durationDays}|${c.claimDeadline}|${c.claimedAt ?? ''}`,
    )
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface ClaimBatchDeclaration {
  declaredTotal: number;
  declaredByTier: Record<MembershipTier, number>;
  declaredFingerprint: string;
}

/** 批量认领汇总:声明对版+摘要/幂等防重+每人上限,空批恒不通过。 */
export function summarizeMembershipClaims(
  claims: MembershipClaim[],
  nowIso: string,
  config: ClaimConfig = {},
  declaration?: ClaimBatchDeclaration,
): ClaimSummary {
  validateConfig(config);
  const seen = new Set<string>();
  for (const claim of claims) {
    validateClaim(claim);
    if (seen.has(claim.claimId)) throw new Error(`duplicate claimId: ${claim.claimId}`);
    seen.add(claim.claimId);
  }
  const byState: Record<ClaimState, number> = {
    'pending-claim': 0,
    claimed: 0,
    'expired-unclaimed': 0,
    'not-yet-open': 0,
    revoked: 0,
    declined: 0,
    invalid: 0,
  };
  const byTier: Record<MembershipTier, number> = { free: 0, entry: 0, mid: 0, high: 0 };
  const digestOwners = new Map<string, string[]>();
  const idempotencyOwners = new Map<string, string[]>();
  const claimedPerUser = new Map<string, number>();
  for (const claim of claims) {
    const verdict = judgeMembershipClaim(claim, nowIso, config);
    byState[verdict.state] += 1;
    byTier[claim.claimTier] += 1;
    if (requireText(claim.claimCodeDigest)) {
      const key = (claim.claimCodeDigest as string).toLowerCase();
      digestOwners.set(key, [...(digestOwners.get(key) ?? []), claim.claimId]);
    }
    if (requireText(claim.idempotencyKey)) {
      const key = claim.idempotencyKey as string;
      idempotencyOwners.set(key, [...(idempotencyOwners.get(key) ?? []), claim.claimId]);
    }
    if (verdict.state === 'claimed') {
      claimedPerUser.set(
        claim.designatedUserId,
        (claimedPerUser.get(claim.designatedUserId) ?? 0) + 1,
      );
    }
  }
  const reusedDigestClaimIds = [...digestOwners.values()]
    .filter((ids) => ids.length > 1)
    .flat()
    .sort();
  const duplicateIdempotencyClaimIds = [...idempotencyOwners.values()]
    .filter((ids) => ids.length > 1)
    .flat()
    .sort();
  const overUserCap =
    config.maxClaimsPerUser !== undefined &&
    [...claimedPerUser.values()].some((n) => n > (config.maxClaimsPerUser as number));
  const fingerprint = fingerprintOf(claims);
  const declarationOk =
    declaration === undefined ||
    (declaration.declaredTotal === claims.length &&
      MEMBERSHIP_TIERS.every((tier) => declaration.declaredByTier[tier] === byTier[tier]) &&
      declaration.declaredFingerprint === fingerprint);
  const passed =
    config.enabled === true &&
    claims.length > 0 &&
    (config.maxBatchSize === undefined || claims.length <= config.maxBatchSize) &&
    byState.invalid === 0 &&
    reusedDigestClaimIds.length === 0 &&
    duplicateIdempotencyClaimIds.length === 0 &&
    !overUserCap &&
    declarationOk;
  return {
    total: claims.length,
    byState,
    byTier,
    reusedDigestClaimIds,
    duplicateIdempotencyClaimIds,
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
    localUnpushed: true,
  };
}

/** 认领动作门:默认关抛;开着也须判定无挡因才许认领。 */
export function assertClaimAllowed(
  claim: MembershipClaim,
  nowIso: string,
  config: ClaimConfig = {},
): ClaimVerdict {
  if (config.enabled !== true) throw new Error('membership claim disabled (default off)');
  const verdict = judgeMembershipClaim(claim, nowIso, config);
  if (verdict.state !== 'claimed') {
    throw new Error(`claim not allowed: state=${verdict.state} blockers=${verdict.blockers.join(',')}`);
  }
  return verdict;
}
