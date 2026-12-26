// 意义引擎总线会员转移片 · 新功能(liudi-new-s6w102-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员转移口径模型(剩余权益从源账户搬到目标账户),不真收费、
//   不真转移、不碰 D1、不部署。转移计划备齐≠已转移≠已收费
//   ≠已开通售卖,金额不出现不计算,price=null。
// - 与交接/迁移/导入/回滚片分工:交接管同一会员持有人变更,
//   迁移管档位变更,导入管外部会员进来,回滚管变更失败退回;
//   本片管剩余权益守恒搬移——源扣多少目标加多少,一份权益
//   不许变成两份,不借转移延期、升档或新开通付费档。
// - 守恒硬门:转移天数>0,源剩余=源原剩余-转移,目标剩余=
//   目标原剩余+转移,逐件重算对版;全量转移源须归零,部分
//   转移源须留正数且转移<源原剩余;目标到期不得晚于源到期
//   与目标原到期中较晚者,不借转移延长总权益。
// - 资格与同意:免费档/试用权益不可转移;源方释放同意、目标方
//   接收同意、双方身份核验三齐;付费档须原权益证据,高级档
//   或部分转移须指挥官批准,运营代转移须批准证据;本人与
//   用户 AI 同一权限同一开关,不另开 AI 行。
// - 不转售/不带数据默认:转移不得有对价转售(平台分成与售卖
//   走会员售卖口径,不私下卖会员);用户数据/知识库默认不随
//   转移,须数据转移另行同意声明才许带;源数据不删
//   (deleteImmediately=false),删除走生命周期口径。
// - 开关不自动继承:源开关撤销声明与目标开关开通声明分开,
//   目标开关走会员开关口径另账,不因转移自动全开。
// - 冷却/快照/窗/幂等:同源距上次转移未满冷却期(可配)恒挡
//   防连环转移;转移前快照引用/时刻/核验证据三齐且不晚于
//   申请;窗外不许声称可转移;源扣账引用与目标入账引用须
//   不同且双齐;幂等键必填;声明总数/逐档数/指纹重算全等,
//   空批恒不通过,单批超上限挡下分批,重复不双计。
//   指纹为 FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 转移原因登记:原因外不自创。 */
export const MEMBERSHIP_TRANSFER_REASONS = [
  'account-consolidation',
  'team-reassignment',
  'vendor-succession',
  'user-request',
  'operator-correction',
] as const;
export type MembershipTransferReason =
  (typeof MEMBERSHIP_TRANSFER_REASONS)[number];

/** 转移种类:全量源归零,部分源留正数。 */
export const MEMBERSHIP_TRANSFER_KINDS = ['full', 'partial'] as const;
export type MembershipTransferKind =
  (typeof MEMBERSHIP_TRANSFER_KINDS)[number];

/** 转移发起方登记:本人/用户 AI 同一权限;运营代转移须批准证据。 */
export const MEMBERSHIP_TRANSFER_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipTransferRequester =
  (typeof MEMBERSHIP_TRANSFER_REQUESTERS)[number];

/** 一笔待转移权益:只记档位/天数守恒/到期/同意与证据引用,不记金额。 */
export interface MembershipTransferEntry {
  sourceUserId: string;
  targetUserId: string;
  kind: MembershipTransferKind;
  tier: MembershipTier;
  /** 试用权益不可转移。 */
  isTrial?: boolean;
  /** 天数守恒四数:源原剩余/转移/源剩余/目标原剩余/目标剩余。 */
  sourceDaysBefore: number;
  transferredDays: number;
  sourceDaysAfter: number;
  targetDaysBefore: number;
  targetDaysAfter: number;
  sourceExpiresAt?: string | null;
  targetExpiresBefore?: string | null;
  targetExpiresAfter?: string | null;
  /** 源释放同意/目标接收同意/双方身份核验:三齐才许转移。 */
  sourceConsentRef?: string | null;
  targetConsentRef?: string | null;
  identityVerifiedRef?: string | null;
  /** 付费档原权益证据:转移不新开通付费档。 */
  priorEntitlementRef?: string | null;
  /** 对价转售声明:出现即恒挡,会员不私下转售。 */
  considerationRef?: string | null;
  /** 数据默认不随转移;带数据须另行同意声明。 */
  dataTransferred?: boolean;
  dataConsentRef?: string | null;
  /** 开关不自动继承:源撤销声明与目标开通声明分开。 */
  sourceSwitchesRevokedRef?: string | null;
  targetSwitchesDeclaredRef?: string | null;
  /** 源扣账与目标入账引用:双齐且不得相同,防一笔账冒充两边。 */
  sourceDebitRef?: string | null;
  targetCreditRef?: string | null;
  /** 同源上次转移时刻:冷却期内恒挡。 */
  lastTransferAt?: string | null;
  evidenceRef?: string | null;
}

/** 转移计划表头:原因/快照/批准/转移窗/声明数/指纹。 */
export interface MembershipTransferPlan {
  transferId: string;
  reason?: MembershipTransferReason;
  triggerEvidenceRef?: string | null;
  requestedBy?: MembershipTransferRequester;
  operatorApprovalRef?: string | null;
  /** 指挥官批准证据:涉及高级档或部分转移时必填。 */
  commanderApprovalRef?: string | null;
  requestedAt: string;
  snapshotRef?: string | null;
  snapshotTakenAt?: string | null;
  snapshotVerifiedRef?: string | null;
  /** 转移窗 [transferStart, transferEnd):窗外不许声称可转移。 */
  transferStart: string;
  transferEnd: string;
  idempotencyKey?: string | null;
  evidenceRef?: string | null;
  declaredTotal?: number | null;
  declaredByTier?: Partial<Record<MembershipTier, number>> | null;
  declaredFingerprint?: string | null;
  entries: readonly MembershipTransferEntry[];
}

export interface MembershipTransferOptions {
  /** 默认关 fail-closed:关着只读判定照常,transferReady 恒 false。 */
  enabled?: boolean;
  now?: string;
  maxBatchSize?: number;
  /** 同源转移冷却天数,可配不写死。 */
  cooldownDays?: number;
}

export interface MembershipTransferVerdict {
  transferId: string;
  enabled: boolean;
  total: number;
  byTier: Record<MembershipTier, number>;
  totalTransferredDays: number;
  sameUser: string[];
  freeOrTrial: string[];
  conservationBroken: string[];
  kindMismatch: string[];
  expiryExtended: string[];
  missingSourceConsent: string[];
  missingTargetConsent: string[];
  missingIdentity: string[];
  missingPriorEntitlement: string[];
  resaleDeclared: string[];
  dataWithoutConsent: string[];
  switchesNotDeclared: string[];
  ledgerRefProblems: string[];
  inCooldown: string[];
  duplicatePairs: string[];
  blockers: string[];
  fingerprint: string;
  transferReady: boolean;
  passed: boolean;
  deleteImmediately: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DEFAULT_MAX_BATCH = 500;
const DEFAULT_COOLDOWN_DAYS = 30;
const DAY_MS = 86_400_000;

function parseTime(value: string | null | undefined, label: string): number {
  if (!value) throw new Error(`membership transfer: missing ${label}`);
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`membership transfer: bad ${label}`);
  return t;
}

function present(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function pairKey(e: MembershipTransferEntry): string {
  return `${e.sourceUserId}->${e.targetUserId}`;
}

/** FNV-1a 轻哈希指纹:顺序无关,明标不冒充密码学签名。 */
export function membershipTransferFingerprint(
  entries: readonly MembershipTransferEntry[],
): string {
  const rows = entries
    .map((e) =>
      [
        e.sourceUserId,
        e.targetUserId,
        e.kind,
        e.tier,
        e.sourceDaysBefore,
        e.transferredDays,
        e.sourceDaysAfter,
        e.targetDaysBefore,
        e.targetDaysAfter,
      ].join('|'),
    )
    .sort();
  let hash = 0x811c9dc5;
  const text = rows.join('\n');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv1a:${hash.toString(16).padStart(8, '0')}:${entries.length}`;
}

export function evaluateMembershipTransfer(
  plan: MembershipTransferPlan,
  options: MembershipTransferOptions = {},
): MembershipTransferVerdict {
  const enabled = options.enabled === true;
  const now = options.now ? parseTime(options.now, 'now') : Date.now();
  const maxBatch = options.maxBatchSize ?? DEFAULT_MAX_BATCH;
  if (!Number.isInteger(maxBatch) || maxBatch <= 0) {
    throw new Error('membership transfer: maxBatchSize must be positive integer');
  }
  const cooldownDays = options.cooldownDays ?? DEFAULT_COOLDOWN_DAYS;
  if (!Number.isFinite(cooldownDays) || cooldownDays < 0) {
    throw new Error('membership transfer: cooldownDays must be non-negative');
  }
  if (!present(plan.transferId)) throw new Error('membership transfer: missing transferId');
  if (
    plan.reason !== undefined &&
    !(MEMBERSHIP_TRANSFER_REASONS as readonly string[]).includes(plan.reason)
  ) {
    throw new Error('membership transfer: unknown reason');
  }
  if (
    plan.requestedBy !== undefined &&
    !(MEMBERSHIP_TRANSFER_REQUESTERS as readonly string[]).includes(plan.requestedBy)
  ) {
    throw new Error('membership transfer: unknown requester');
  }
  const requestedAt = parseTime(plan.requestedAt, 'requestedAt');
  const start = parseTime(plan.transferStart, 'transferStart');
  const end = parseTime(plan.transferEnd, 'transferEnd');
  if (end <= start) throw new Error('membership transfer: transfer window inverted');

  const blockers: string[] = [];
  if (!plan.reason) blockers.push('missing-reason');
  if (!present(plan.triggerEvidenceRef)) blockers.push('missing-trigger-evidence');
  if (!present(plan.evidenceRef)) blockers.push('missing-evidence');
  if (!present(plan.idempotencyKey)) blockers.push('missing-idempotency-key');
  if (plan.requestedBy === 'operator' && !present(plan.operatorApprovalRef)) {
    blockers.push('missing-operator-approval');
  }
  if (!present(plan.snapshotRef)) blockers.push('missing-snapshot');
  if (!present(plan.snapshotVerifiedRef)) blockers.push('missing-snapshot-verification');
  if (plan.snapshotTakenAt) {
    const snapAt = parseTime(plan.snapshotTakenAt, 'snapshotTakenAt');
    if (snapAt > start) blockers.push('snapshot-after-window-start');
    if (snapAt > requestedAt) blockers.push('snapshot-after-request');
  } else {
    blockers.push('missing-snapshot-time');
  }
  if (now < start) blockers.push('window-not-started');
  if (now >= end) blockers.push('window-expired');
  if (requestedAt > now) blockers.push('requested-in-future');
  if (plan.entries.length === 0) blockers.push('empty-batch');
  if (plan.entries.length > maxBatch) blockers.push('batch-over-limit');

  const byTier: Record<MembershipTier, number> = { free: 0, entry: 0, mid: 0, high: 0 };
  let totalTransferredDays = 0;
  let needsCommander = false;
  const sameUser: string[] = [];
  const freeOrTrial: string[] = [];
  const conservationBroken: string[] = [];
  const kindMismatch: string[] = [];
  const expiryExtended: string[] = [];
  const missingSourceConsent: string[] = [];
  const missingTargetConsent: string[] = [];
  const missingIdentity: string[] = [];
  const missingPriorEntitlement: string[] = [];
  const resaleDeclared: string[] = [];
  const dataWithoutConsent: string[] = [];
  const switchesNotDeclared: string[] = [];
  const ledgerRefProblems: string[] = [];
  const inCooldown: string[] = [];
  const seenPairs = new Set<string>();
  const duplicatePairs: string[] = [];
  const seenSources = new Set<string>();

  for (const entry of plan.entries) {
    if (!present(entry.sourceUserId) || !present(entry.targetUserId)) {
      throw new Error('membership transfer: missing user');
    }
    if (!(MEMBERSHIP_TRANSFER_KINDS as readonly string[]).includes(entry.kind)) {
      throw new Error('membership transfer: unknown kind');
    }
    if (!(MEMBERSHIP_TIERS as readonly string[]).includes(entry.tier)) {
      throw new Error('membership transfer: unknown tier');
    }
    for (const days of [
      entry.sourceDaysBefore,
      entry.transferredDays,
      entry.sourceDaysAfter,
      entry.targetDaysBefore,
      entry.targetDaysAfter,
    ]) {
      if (!Number.isInteger(days) || days < 0) {
        throw new Error('membership transfer: days must be non-negative integers');
      }
    }
    const key = pairKey(entry);
    if (seenPairs.has(key)) duplicatePairs.push(key);
    seenPairs.add(key);
    if (seenSources.has(entry.sourceUserId)) duplicatePairs.push(key);
    seenSources.add(entry.sourceUserId);
    byTier[entry.tier] += 1;
    totalTransferredDays += entry.transferredDays;
    if (entry.tier === 'high' || entry.kind === 'partial') needsCommander = true;
    if (entry.sourceUserId === entry.targetUserId) sameUser.push(key);
    if (entry.tier === 'free' || entry.isTrial === true) freeOrTrial.push(key);
    if (
      entry.transferredDays <= 0 ||
      entry.sourceDaysAfter !== entry.sourceDaysBefore - entry.transferredDays ||
      entry.targetDaysAfter !== entry.targetDaysBefore + entry.transferredDays
    ) {
      conservationBroken.push(key);
    }
    if (
      (entry.kind === 'full' && entry.sourceDaysAfter !== 0) ||
      (entry.kind === 'partial' &&
        (entry.sourceDaysAfter <= 0 ||
          entry.transferredDays >= entry.sourceDaysBefore))
    ) {
      kindMismatch.push(key);
    }
    if (entry.tier !== 'free') {
      if (!present(entry.priorEntitlementRef)) missingPriorEntitlement.push(key);
      if (!entry.sourceExpiresAt || !entry.targetExpiresAfter) {
        expiryExtended.push(key);
      } else {
        const ceiling = Math.max(
          parseTime(entry.sourceExpiresAt, 'sourceExpiresAt'),
          entry.targetExpiresBefore
            ? parseTime(entry.targetExpiresBefore, 'targetExpiresBefore')
            : Number.NEGATIVE_INFINITY,
        );
        if (parseTime(entry.targetExpiresAfter, 'targetExpiresAfter') > ceiling) {
          expiryExtended.push(key);
        }
      }
    }
    if (!present(entry.sourceConsentRef)) missingSourceConsent.push(key);
    if (!present(entry.targetConsentRef)) missingTargetConsent.push(key);
    if (!present(entry.identityVerifiedRef)) missingIdentity.push(key);
    if (present(entry.considerationRef)) resaleDeclared.push(key);
    if (entry.dataTransferred === true && !present(entry.dataConsentRef)) {
      dataWithoutConsent.push(key);
    }
    if (
      !present(entry.sourceSwitchesRevokedRef) ||
      !present(entry.targetSwitchesDeclaredRef)
    ) {
      switchesNotDeclared.push(key);
    }
    if (
      !present(entry.sourceDebitRef) ||
      !present(entry.targetCreditRef) ||
      entry.sourceDebitRef === entry.targetCreditRef
    ) {
      ledgerRefProblems.push(key);
    }
    if (entry.lastTransferAt) {
      const last = parseTime(entry.lastTransferAt, 'lastTransferAt');
      if (now - last < cooldownDays * DAY_MS) inCooldown.push(key);
    }
    if (!present(entry.evidenceRef)) blockers.push(`missing-entry-evidence:${key}`);
  }

  if (needsCommander && !present(plan.commanderApprovalRef)) {
    blockers.push('missing-commander-approval');
  }
  if (sameUser.length > 0) blockers.push('same-user');
  if (freeOrTrial.length > 0) blockers.push('free-or-trial-not-transferable');
  if (conservationBroken.length > 0) blockers.push('conservation-broken');
  if (kindMismatch.length > 0) blockers.push('kind-mismatch');
  if (expiryExtended.length > 0) blockers.push('expiry-extended');
  if (missingSourceConsent.length > 0) blockers.push('missing-source-consent');
  if (missingTargetConsent.length > 0) blockers.push('missing-target-consent');
  if (missingIdentity.length > 0) blockers.push('missing-identity-verification');
  if (missingPriorEntitlement.length > 0) blockers.push('missing-prior-entitlement');
  if (resaleDeclared.length > 0) blockers.push('resale-declared');
  if (dataWithoutConsent.length > 0) blockers.push('data-without-consent');
  if (switchesNotDeclared.length > 0) blockers.push('switches-not-declared');
  if (ledgerRefProblems.length > 0) blockers.push('ledger-ref-problems');
  if (inCooldown.length > 0) blockers.push('in-cooldown');
  if (duplicatePairs.length > 0) blockers.push('duplicate-pairs');

  const fingerprint = membershipTransferFingerprint(plan.entries);
  if (
    plan.declaredTotal !== undefined &&
    plan.declaredTotal !== null &&
    plan.declaredTotal !== plan.entries.length
  ) {
    blockers.push('declared-total-mismatch');
  }
  if (plan.declaredByTier) {
    for (const tier of MEMBERSHIP_TIERS) {
      const declared = plan.declaredByTier[tier];
      if (declared !== undefined && declared !== byTier[tier]) {
        blockers.push(`declared-tier-mismatch:${tier}`);
      }
    }
  }
  if (present(plan.declaredFingerprint) && plan.declaredFingerprint !== fingerprint) {
    blockers.push('declared-fingerprint-mismatch');
  }

  const ready = blockers.length === 0;
  return {
    transferId: plan.transferId,
    enabled,
    total: plan.entries.length,
    byTier,
    totalTransferredDays,
    sameUser,
    freeOrTrial,
    conservationBroken,
    kindMismatch,
    expiryExtended,
    missingSourceConsent,
    missingTargetConsent,
    missingIdentity,
    missingPriorEntitlement,
    resaleDeclared,
    dataWithoutConsent,
    switchesNotDeclared,
    ledgerRefProblems,
    inCooldown,
    duplicatePairs,
    blockers,
    fingerprint,
    transferReady: enabled && ready,
    passed: enabled && ready,
    deleteImmediately: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertMembershipTransferReady(
  plan: MembershipTransferPlan,
  options: MembershipTransferOptions = {},
): MembershipTransferVerdict {
  const verdict = evaluateMembershipTransfer(plan, options);
  if (!verdict.transferReady) {
    throw new Error(
      `membership transfer not ready: ${verdict.blockers.join(',') || 'disabled'}`,
    );
  }
  return verdict;
}
