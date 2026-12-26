// 意义引擎总线会员邀请片 · 新功能(liudi-new-s6w105-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员邀请口径模型,不真收费、不真开通、不真发邀请、不碰 D1、
//   不部署。邀请判定备齐≠已真发出≠已接受开通≠已收费≠已送达,
//   金额不出现不计算,price=null。
// - 与赠送/认领/优惠券/试用片分工:赠送管新赠权益到收礼人,认领管
//   待认领权益被谁认走,优惠管折扣率,试用管试用期;本片管「谁邀
//   谁、凭什么资格邀、被邀人接受后双方各得什么」本身。邀请不是
//   买卖不得有对价,邀请权益不得转卖,被邀人不得是已有付费会员
//   冒充新用户刷奖励。
// - 邀请人门:邀请人须为付费档(entry/mid/high)且资格证据必填,
//   免费档邀请恒挡(免费本就可用,邀了是垫数);平台/运营邀请须
//   指挥官批准证据。自邀恒挡,被邀人只许本人或其用户 AI(同一
//   权限同一开关,不另开 AI 行)接受,他人代接受恒挡,运营代接受
//   须批准+被邀人同意双齐,运营不能替用户点头。
// - 邀请凭证只存摘要:inviteCodeDigest 须 64 位十六进制,原文邀请码
//   不进账(出现 rawInviteCode 恒挡),摘要跨邀请复用逐件点名防一码
//   多邀;同一被邀人只许接受一次,重复接受/幂等键重复恒挡;互邀
//   成环(A 邀 B 且 B 邀 A 同批)逐件点名防刷环。
// - 窗口与状态:邀请窗未开始/过期(恰到截止即过期)恒挡;已撤销/
//   已拒绝邀请不可接受;接受时刻不得早于邀请发出、不得在未来。
//   撤销/拒绝与接受同存判矛盾恒挡。未接受不自动开通。
// - 奖励不降档不缩短:双方奖励档不得高于各自当前档之上两档以上
//   (防低档刷高档),被邀人当前档高于奖励档接受恒挡不悄悄降档;
//   同档奖励到期取现到期与接受+时长较晚者。高级档奖励须指挥官
//   批准证据。奖励时长/每邀请人邀请数/每被邀人接受数上限配置
//   注入不写死,未配置不开邀请(fail-closed,不垫不限额)。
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

/** 邀请渠道登记:渠道外不自创。 */
export const MEMBERSHIP_INVITE_CHANNELS = [
  'user-invite',
  'platform-campaign',
  'operator-invite',
] as const;
export type MembershipInviteChannel = (typeof MEMBERSHIP_INVITE_CHANNELS)[number];

/** 接受发起方登记:本人/用户 AI 同一权限;运营代接受须批准+被邀人同意。 */
export const MEMBERSHIP_INVITE_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipInviteRequester = (typeof MEMBERSHIP_INVITE_REQUESTERS)[number];

/** 一笔会员邀请及其接受记录:只记档位/时长/窗口/证据引用,不记金额不记邀请码原文。 */
export interface MembershipInvite {
  inviteId: string;
  channel: MembershipInviteChannel;
  /** 邀请人:须付费档。 */
  inviterUserId: string;
  inviterTier: MembershipTier;
  /** 被邀人:只许本人或其用户 AI 接受,不得与邀请人同人。 */
  inviteeUserId: string;
  /** 被邀人是否已有付费会员:是则冒充新用户恒挡。 */
  inviteeAlreadyPaid?: boolean;
  /** 双方奖励档;免费档奖励不发(垫数)。 */
  rewardTier: MembershipTier;
  /** 奖励时长天数:正整数,不超配置上限。 */
  rewardDays: number;
  /** 邀请发出时刻 ISO。 */
  issuedAt: string;
  /** 接受窗开始 ISO。 */
  acceptWindowStart: string;
  /** 接受截止 ISO;恰到截止未接受即过期。 */
  acceptDeadline: string;
  /** 邀请人资格证据引用:必填。 */
  eligibilityEvidenceRef?: string | null;
  /** 邀请凭证摘要:64 位十六进制,原文不进账。 */
  inviteCodeDigest?: string | null;
  /** 邀请码原文:出现恒挡,凭证原文不进账。 */
  rawInviteCode?: string | null;
  /** 有对价=买卖邀请名额,恒挡。 */
  hasConsideration?: boolean;
  /** 接受时刻 ISO;须同时带接受人/同意证据/幂等键。 */
  acceptedAt?: string | null;
  /** 接受人:须为被邀人本人或其用户 AI 标识。 */
  acceptedBy?: string | null;
  requester?: MembershipInviteRequester | null;
  /** 被邀人同意证据引用:接受必填,运营代接受也不能免。 */
  consentEvidenceRef?: string | null;
  /** 平台/运营邀请、高级档奖励、运营代接受批准证据引用。 */
  approvalEvidenceRef?: string | null;
  /** 幂等键:接受必填,全账唯一防重复接受。 */
  idempotencyKey?: string | null;
  /** 被邀人接受时当前档;高于奖励档接受恒挡不降档。 */
  inviteeTierAtAccept?: MembershipTier | null;
  /** 被邀人接受时现到期 ISO(同档续期取较晚者);无则 null。 */
  inviteeExpiresAtAtAccept?: string | null;
  /** 撤销时刻 ISO;已撤销不可接受,须理由+证据。 */
  revokedAt?: string | null;
  revokeReason?: string | null;
  revokeEvidenceRef?: string | null;
  /** 拒绝时刻 ISO;被邀人拒绝后不可再接受。 */
  declinedAt?: string | null;
  declineEvidenceRef?: string | null;
}

export interface InviteConfig {
  /** 奖励时长上限天数(配置注入不写死):未配置不开邀请。 */
  maxRewardDays?: number;
  /** 每邀请人邀请笔数上限(配置注入):未配置不开邀请。 */
  maxInvitesPerInviter?: number;
  /** 每被邀人接受笔数上限(配置注入):未配置不开邀请。 */
  maxAcceptsPerInvitee?: number;
  /** 单批上限(可配);超限挡下分批。 */
  maxBatchSize?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,邀请/接受/撤销/拒绝抛。 */
  enabled?: boolean;
}

export type InviteState =
  | 'pending-accept' // 待接受,未生效
  | 'accepted' // 已接受生效(模型判定,≠真开通)
  | 'expired-unaccepted' // 接受窗过期未接受,失效不自动开通
  | 'not-yet-open' // 接受窗未开始
  | 'revoked' // 已撤销
  | 'declined' // 被邀人已拒绝
  | 'invalid'; // 记录坏,fail-closed

export interface InviteVerdict {
  inviteId: string;
  state: InviteState;
  /** 被邀人奖励到期 ISO(仅 accepted 有值):同档取较晚者,升档为接受+时长。 */
  inviteeRewardExpiresAt: string | null;
  blockers: string[];
}

export interface InviteSummary {
  total: number;
  byState: Record<InviteState, number>;
  byTier: Record<MembershipTier, number>;
  /** 摘要复用跨邀请逐件点名(一码多邀)。 */
  reusedDigestInviteIds: string[];
  /** 幂等键重复逐件点名。 */
  duplicateIdempotencyInviteIds: string[];
  /** 同批互邀成环逐件点名(A 邀 B 且 B 邀 A)。 */
  circularInviteIds: string[];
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

function validateInvite(invite: MembershipInvite): void {
  if (!requireText(invite.inviteId)) throw new Error('inviteId required');
  if (!MEMBERSHIP_INVITE_CHANNELS.includes(invite.channel)) {
    throw new Error(`unknown invite channel: ${invite.channel}`);
  }
  if (!requireText(invite.inviterUserId)) throw new Error('inviterUserId required');
  if (!requireText(invite.inviteeUserId)) throw new Error('inviteeUserId required');
  if (!MEMBERSHIP_TIERS.includes(invite.inviterTier)) {
    throw new Error(`unknown inviter tier: ${invite.inviterTier}`);
  }
  if (!MEMBERSHIP_TIERS.includes(invite.rewardTier)) {
    throw new Error(`unknown reward tier: ${invite.rewardTier}`);
  }
  if (!Number.isInteger(invite.rewardDays) || invite.rewardDays <= 0) {
    throw new Error('rewardDays must be positive integer');
  }
  const issued = parseIso(invite.issuedAt, 'issuedAt');
  const start = parseIso(invite.acceptWindowStart, 'acceptWindowStart');
  const deadline = parseIso(invite.acceptDeadline, 'acceptDeadline');
  if (issued === null || start === null || deadline === null) {
    throw new Error('issuedAt/acceptWindowStart/acceptDeadline required');
  }
  if (start < issued) throw new Error('acceptWindowStart before issuedAt');
  if (deadline <= start) throw new Error('acceptDeadline must be after acceptWindowStart');
  parseIso(invite.acceptedAt, 'acceptedAt');
  parseIso(invite.inviteeExpiresAtAtAccept, 'inviteeExpiresAtAtAccept');
  parseIso(invite.revokedAt, 'revokedAt');
  parseIso(invite.declinedAt, 'declinedAt');
  if (
    invite.requester !== null &&
    invite.requester !== undefined &&
    !MEMBERSHIP_INVITE_REQUESTERS.includes(invite.requester)
  ) {
    throw new Error(`unknown invite requester: ${invite.requester}`);
  }
  if (
    invite.inviteeTierAtAccept !== null &&
    invite.inviteeTierAtAccept !== undefined &&
    !MEMBERSHIP_TIERS.includes(invite.inviteeTierAtAccept)
  ) {
    throw new Error(`unknown invitee tier: ${invite.inviteeTierAtAccept}`);
  }
}

function validateConfig(config: InviteConfig): void {
  for (const [name, value] of [
    ['maxRewardDays', config.maxRewardDays],
    ['maxInvitesPerInviter', config.maxInvitesPerInviter],
    ['maxAcceptsPerInvitee', config.maxAcceptsPerInvitee],
    ['maxBatchSize', config.maxBatchSize],
  ] as const) {
    if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
      throw new Error(`${name} must be positive integer`);
    }
  }
}

/** 单笔邀请判定:只读判读,关着照常出数但 passed 恒 false。 */
export function judgeMembershipInvite(
  invite: MembershipInvite,
  nowIso: string,
  config: InviteConfig = {},
): InviteVerdict {
  validateInvite(invite);
  validateConfig(config);
  const now = parseIso(nowIso, 'now');
  if (now === null) throw new Error('now required');
  const issued = Date.parse(invite.issuedAt);
  const start = Date.parse(invite.acceptWindowStart);
  const deadline = Date.parse(invite.acceptDeadline);
  const acceptedAt = parseIso(invite.acceptedAt, 'acceptedAt');
  const revokedAt = parseIso(invite.revokedAt, 'revokedAt');
  const declinedAt = parseIso(invite.declinedAt, 'declinedAt');

  const blockers: string[] = [];
  if (invite.inviterUserId === invite.inviteeUserId) blockers.push('self-invite-blocked');
  if (invite.inviterTier === 'free') blockers.push('free-inviter-blocked');
  if (invite.inviteeAlreadyPaid) blockers.push('invitee-already-paid-blocked');
  if (invite.rewardTier === 'free') blockers.push('free-reward-not-issued');
  if (TIER_RANK[invite.rewardTier] > TIER_RANK[invite.inviterTier] + 1) {
    blockers.push('reward-tier-too-far-above-inviter');
  }
  if (invite.hasConsideration) blockers.push('consideration-resale-blocked');
  if (!requireText(invite.eligibilityEvidenceRef)) blockers.push('eligibility-evidence-missing');
  if (requireText(invite.rawInviteCode)) blockers.push('raw-invite-code-in-ledger');
  if (!requireText(invite.inviteCodeDigest) || !DIGEST_RE.test(invite.inviteCodeDigest as string)) {
    blockers.push('invite-code-digest-missing-or-bad');
  }
  if (config.maxRewardDays === undefined) blockers.push('max-reward-days-unconfigured');
  else if (invite.rewardDays > config.maxRewardDays) blockers.push('reward-over-cap');
  if (config.maxInvitesPerInviter === undefined) {
    blockers.push('max-invites-per-inviter-unconfigured');
  }
  if (config.maxAcceptsPerInvitee === undefined) {
    blockers.push('max-accepts-per-invitee-unconfigured');
  }
  if (invite.channel !== 'user-invite' && !requireText(invite.approvalEvidenceRef)) {
    blockers.push('platform-operator-invite-approval-missing');
  }
  if (invite.rewardTier === 'high' && !requireText(invite.approvalEvidenceRef)) {
    blockers.push('high-tier-approval-missing');
  }
  if (revokedAt !== null && (!requireText(invite.revokeReason) || !requireText(invite.revokeEvidenceRef))) {
    blockers.push('revoke-reason-evidence-missing');
  }
  if (declinedAt !== null && !requireText(invite.declineEvidenceRef)) {
    blockers.push('decline-evidence-missing');
  }
  if (acceptedAt !== null && (revokedAt !== null || declinedAt !== null)) {
    blockers.push('accepted-and-revoked-or-declined-contradiction');
  }

  let inviteeRewardExpiresAt: string | null = null;
  if (acceptedAt !== null) {
    if (acceptedAt < issued) blockers.push('accepted-before-issued');
    if (acceptedAt < start) blockers.push('accepted-before-window');
    if (acceptedAt >= deadline) blockers.push('accepted-after-deadline');
    if (acceptedAt > now) blockers.push('accepted-in-future');
    if (!requireText(invite.acceptedBy)) blockers.push('accepted-by-missing');
    else if (
      invite.acceptedBy !== invite.inviteeUserId &&
      invite.acceptedBy !== `${invite.inviteeUserId}:ai`
    ) {
      blockers.push('accepted-by-other-blocked');
    }
    if (!invite.requester) blockers.push('requester-missing');
    if (invite.requester === 'operator' && !requireText(invite.approvalEvidenceRef)) {
      blockers.push('operator-accept-approval-missing');
    }
    if (!requireText(invite.consentEvidenceRef)) blockers.push('consent-evidence-missing');
    if (!requireText(invite.idempotencyKey)) blockers.push('idempotency-key-missing');
    const currentTier = invite.inviteeTierAtAccept ?? null;
    if (currentTier === null) blockers.push('invitee-tier-missing');
    else if (TIER_RANK[currentTier] > TIER_RANK[invite.rewardTier]) {
      blockers.push('would-downgrade-blocked');
    } else {
      const rewardExpiry = acceptedAt + invite.rewardDays * DAY_MS;
      const currentExpiry = parseIso(invite.inviteeExpiresAtAtAccept, 'inviteeExpiresAtAtAccept');
      const effective =
        currentTier === invite.rewardTier && currentExpiry !== null
          ? Math.max(currentExpiry, rewardExpiry)
          : rewardExpiry;
      inviteeRewardExpiresAt = new Date(effective).toISOString();
    }
  }

  let state: InviteState;
  if (blockers.length > 0) state = 'invalid';
  else if (acceptedAt !== null) state = 'accepted';
  else if (revokedAt !== null) state = 'revoked';
  else if (declinedAt !== null) state = 'declined';
  else if (now < start) state = 'not-yet-open';
  else if (now >= deadline) state = 'expired-unaccepted';
  else state = 'pending-accept';
  if (state !== 'accepted') inviteeRewardExpiresAt = null;

  return { inviteId: invite.inviteId, state, inviteeRewardExpiresAt, blockers };
}

function fingerprintOf(invites: MembershipInvite[]): string {
  const canonical = [...invites]
    .sort((a, b) => a.inviteId.localeCompare(b.inviteId))
    .map(
      (i) =>
        `${i.inviteId}|${i.channel}|${i.inviterUserId}|${i.inviteeUserId}|${i.rewardTier}|${i.rewardDays}|${i.acceptDeadline}|${i.acceptedAt ?? ''}`,
    )
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface InviteBatchDeclaration {
  declaredTotal: number;
  declaredByTier: Record<MembershipTier, number>;
  declaredFingerprint: string;
}

/** 批量邀请汇总:声明对版+摘要/幂等防重+互邀成环+双上限,空批恒不通过。 */
export function summarizeMembershipInvites(
  invites: MembershipInvite[],
  nowIso: string,
  config: InviteConfig = {},
  declaration?: InviteBatchDeclaration,
): InviteSummary {
  validateConfig(config);
  const seen = new Set<string>();
  for (const invite of invites) {
    validateInvite(invite);
    if (seen.has(invite.inviteId)) throw new Error(`duplicate inviteId: ${invite.inviteId}`);
    seen.add(invite.inviteId);
  }
  const byState: Record<InviteState, number> = {
    'pending-accept': 0,
    accepted: 0,
    'expired-unaccepted': 0,
    'not-yet-open': 0,
    revoked: 0,
    declined: 0,
    invalid: 0,
  };
  const byTier: Record<MembershipTier, number> = { free: 0, entry: 0, mid: 0, high: 0 };
  const digestOwners = new Map<string, string[]>();
  const idempotencyOwners = new Map<string, string[]>();
  const invitesPerInviter = new Map<string, number>();
  const acceptsPerInvitee = new Map<string, number>();
  const pairKeys = new Map<string, string[]>();
  for (const invite of invites) {
    const verdict = judgeMembershipInvite(invite, nowIso, config);
    byState[verdict.state] += 1;
    byTier[invite.rewardTier] += 1;
    if (requireText(invite.inviteCodeDigest)) {
      const key = (invite.inviteCodeDigest as string).toLowerCase();
      digestOwners.set(key, [...(digestOwners.get(key) ?? []), invite.inviteId]);
    }
    if (requireText(invite.idempotencyKey)) {
      const key = invite.idempotencyKey as string;
      idempotencyOwners.set(key, [...(idempotencyOwners.get(key) ?? []), invite.inviteId]);
    }
    invitesPerInviter.set(
      invite.inviterUserId,
      (invitesPerInviter.get(invite.inviterUserId) ?? 0) + 1,
    );
    if (verdict.state === 'accepted') {
      acceptsPerInvitee.set(
        invite.inviteeUserId,
        (acceptsPerInvitee.get(invite.inviteeUserId) ?? 0) + 1,
      );
    }
    const pair = `${invite.inviterUserId}->${invite.inviteeUserId}`;
    pairKeys.set(pair, [...(pairKeys.get(pair) ?? []), invite.inviteId]);
  }
  const reusedDigestInviteIds = [...digestOwners.values()]
    .filter((ids) => ids.length > 1)
    .flat()
    .sort();
  const duplicateIdempotencyInviteIds = [...idempotencyOwners.values()]
    .filter((ids) => ids.length > 1)
    .flat()
    .sort();
  const circular = new Set<string>();
  for (const invite of invites) {
    const reverse = `${invite.inviteeUserId}->${invite.inviterUserId}`;
    if (pairKeys.has(reverse)) {
      circular.add(invite.inviteId);
      for (const id of pairKeys.get(reverse) ?? []) circular.add(id);
    }
  }
  const circularInviteIds = [...circular].sort();
  const overInviterCap =
    config.maxInvitesPerInviter !== undefined &&
    [...invitesPerInviter.values()].some((n) => n > (config.maxInvitesPerInviter as number));
  const overInviteeCap =
    config.maxAcceptsPerInvitee !== undefined &&
    [...acceptsPerInvitee.values()].some((n) => n > (config.maxAcceptsPerInvitee as number));
  const fingerprint = fingerprintOf(invites);
  const declarationOk =
    declaration === undefined ||
    (declaration.declaredTotal === invites.length &&
      MEMBERSHIP_TIERS.every((tier) => declaration.declaredByTier[tier] === byTier[tier]) &&
      declaration.declaredFingerprint === fingerprint);
  const passed =
    config.enabled === true &&
    invites.length > 0 &&
    (config.maxBatchSize === undefined || invites.length <= config.maxBatchSize) &&
    byState.invalid === 0 &&
    reusedDigestInviteIds.length === 0 &&
    duplicateIdempotencyInviteIds.length === 0 &&
    circularInviteIds.length === 0 &&
    !overInviterCap &&
    !overInviteeCap &&
    declarationOk;
  return {
    total: invites.length,
    byState,
    byTier,
    reusedDigestInviteIds,
    duplicateIdempotencyInviteIds,
    circularInviteIds,
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
    localUnpushed: true,
  };
}

/** 邀请接受动作门:默认关抛;开着也须判定无挡因且在窗内待接受才许接受。 */
export function assertInviteAcceptAllowed(
  invite: MembershipInvite,
  nowIso: string,
  config: InviteConfig = {},
): void {
  if (config.enabled !== true) throw new Error('membership invite disabled (default off)');
  const verdict = judgeMembershipInvite(invite, nowIso, config);
  if (verdict.state !== 'pending-accept') {
    throw new Error(
      `invite not acceptable: state=${verdict.state} blockers=${verdict.blockers.join(',')}`,
    );
  }
}
