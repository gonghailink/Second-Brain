// 意义引擎总线会员交接片 · 新功能(liudi-new-s6w101-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员交接口径模型(会员持有人/管理责任从旧方交到新方),不真收费、
//   不真转移、不碰 D1、不部署。交接计划备齐≠已交接≠已收费
//   ≠已开通售卖,金额不出现不计算,price=null。
// - 与迁移/导入/回滚/快照片分工:迁移管档位变更,导入管外部会员
//   进来,回滚管变更失败退回,快照管留底;本片管同一会员的
//   持有人交接——档位/到期/开关默认原样保留,交接不是升降档,
//   不借交接悄悄降档、延期或新开通付费档。
// - 双方同意硬门:旧持有人释放同意与新持有人接收同意双齐才许
//   交接;运营代交接须批准证据,付费档/高级档交接须指挥官批准
//   与原权益证据;本人与用户 AI 同一权限同一开关,不另开 AI 行。
// - 交接前快照先行:快照引用/时刻/核验证据三齐且早于交接窗,
//   没留底不许声称能交接;交接不删数据(deleteImmediately=false),
//   用户储存与知识库不随交接删除,删除走生命周期口径。
// - 逐会员对版:交接后档须与交接前档全等,到期不得借交接延长,
//   开关须明示保留或逐项声明变更(变更走开关口径另账);新旧
//   持有人不得同人,同一会员不得同时交到两处,重复不双计。
// - 交接窗/幂等/声明数:窗外不许声称可交接,幂等键必填防重复
//   交接,声明总数/逐档数/指纹须与明细重算全等,空批恒不通过,
//   单批超上限挡下分批。指纹为 FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 交接原因登记:原因外不自创。 */
export const MEMBERSHIP_HANDOVER_REASONS = [
  'account-transfer',
  'team-admin-change',
  'vendor-succession',
  'operator-reassignment',
  'user-request',
] as const;
export type MembershipHandoverReason =
  (typeof MEMBERSHIP_HANDOVER_REASONS)[number];

/** 交接发起方登记:本人/用户 AI 同一权限;运营代交接须批准证据。 */
export const MEMBERSHIP_HANDOVER_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipHandoverRequester =
  (typeof MEMBERSHIP_HANDOVER_REQUESTERS)[number];

/** 一名待交接会员:只记档位/到期/开关声明与证据引用,不记金额。 */
export interface MembershipHandoverEntry {
  userId: string;
  /** 旧持有人与新持有人:不得同人,不得为空。 */
  fromHolderId: string;
  toHolderId: string;
  /** 交接前档与交接后档:须全等,交接不是升降档。 */
  tierBefore: MembershipTier;
  tierAfter: MembershipTier;
  /** 交接前到期与交接后到期:不得借交接延长;免费档可为 null。 */
  expiresBefore?: string | null;
  expiresAfter?: string | null;
  /** 旧方释放同意与新方接收同意证据:双齐才许交接。 */
  releaseConsentRef?: string | null;
  acceptConsentRef?: string | null;
  /** 付费档原权益证据:交接不新开通付费档。 */
  priorEntitlementRef?: string | null;
  /** 开关保留声明:明示原样保留;变更须逐项声明并走开关口径。 */
  switchesPreserved?: boolean;
  switchChangesDeclaredRef?: string | null;
  evidenceRef?: string | null;
}

/** 交接计划表头:原因/快照/批准/交接窗/声明数/指纹。 */
export interface MembershipHandoverPlan {
  handoverId: string;
  reason?: MembershipHandoverReason;
  /** 触发证据:交接须有据,不口头交接。 */
  triggerEvidenceRef?: string | null;
  requestedBy?: MembershipHandoverRequester;
  /** 运营代交接批准证据;requestedBy=operator 时必填。 */
  operatorApprovalRef?: string | null;
  /** 指挥官批准证据:涉及付费档或高级档时必填。 */
  commanderApprovalRef?: string | null;
  requestedAt: string;
  /** 交接前快照引用/时刻/核验证据:没留底不许声称能交接。 */
  snapshotRef?: string | null;
  snapshotTakenAt?: string | null;
  snapshotVerifiedRef?: string | null;
  /** 交接窗 [handoverStart, handoverEnd):窗外不许声称可交接。 */
  handoverStart: string;
  handoverEnd: string;
  /** 幂等键:防同一交接重复执行。 */
  idempotencyKey?: string | null;
  evidenceRef?: string | null;
  declaredTotal?: number | null;
  declaredByTier?: Partial<Record<MembershipTier, number>> | null;
  declaredFingerprint?: string | null;
  entries: readonly MembershipHandoverEntry[];
}

export interface MembershipHandoverOptions {
  /** 默认关 fail-closed:关着只读判定照常,handoverReady 恒 false。 */
  enabled?: boolean;
  now?: string;
  maxBatchSize?: number;
}

export interface MembershipHandoverVerdict {
  handoverId: string;
  enabled: boolean;
  total: number;
  byTier: Record<MembershipTier, number>;
  paidEntries: string[];
  highEntries: string[];
  sameHolder: string[];
  tierChanged: string[];
  expiryExtended: string[];
  missingReleaseConsent: string[];
  missingAcceptConsent: string[];
  missingPriorEntitlement: string[];
  switchesNotPreserved: string[];
  duplicateUsers: string[];
  duplicateTargets: string[];
  blockers: string[];
  fingerprint: string;
  handoverReady: boolean;
  passed: boolean;
  deleteImmediately: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DEFAULT_MAX_BATCH = 500;

function parseTime(value: string | null | undefined, label: string): number {
  if (!value) throw new Error(`membership handover: missing ${label}`);
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`membership handover: bad ${label}`);
  return t;
}

function present(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/** FNV-1a 轻哈希指纹:顺序无关,明标不冒充密码学签名。 */
export function membershipHandoverFingerprint(
  entries: readonly MembershipHandoverEntry[],
): string {
  const rows = entries
    .map((e) =>
      [
        e.userId,
        e.fromHolderId,
        e.toHolderId,
        e.tierBefore,
        e.tierAfter,
        e.expiresBefore ?? '',
        e.expiresAfter ?? '',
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

export function evaluateMembershipHandover(
  plan: MembershipHandoverPlan,
  options: MembershipHandoverOptions = {},
): MembershipHandoverVerdict {
  const enabled = options.enabled === true;
  const now = options.now ? parseTime(options.now, 'now') : Date.now();
  const maxBatch = options.maxBatchSize ?? DEFAULT_MAX_BATCH;
  if (!Number.isInteger(maxBatch) || maxBatch <= 0) {
    throw new Error('membership handover: maxBatchSize must be positive integer');
  }
  if (!present(plan.handoverId)) throw new Error('membership handover: missing handoverId');
  if (
    plan.reason !== undefined &&
    !(MEMBERSHIP_HANDOVER_REASONS as readonly string[]).includes(plan.reason)
  ) {
    throw new Error('membership handover: unknown reason');
  }
  if (
    plan.requestedBy !== undefined &&
    !(MEMBERSHIP_HANDOVER_REQUESTERS as readonly string[]).includes(plan.requestedBy)
  ) {
    throw new Error('membership handover: unknown requester');
  }
  const requestedAt = parseTime(plan.requestedAt, 'requestedAt');
  const start = parseTime(plan.handoverStart, 'handoverStart');
  const end = parseTime(plan.handoverEnd, 'handoverEnd');
  if (end <= start) throw new Error('membership handover: handover window inverted');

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
  const paidEntries: string[] = [];
  const highEntries: string[] = [];
  const sameHolder: string[] = [];
  const tierChanged: string[] = [];
  const expiryExtended: string[] = [];
  const missingReleaseConsent: string[] = [];
  const missingAcceptConsent: string[] = [];
  const missingPriorEntitlement: string[] = [];
  const switchesNotPreserved: string[] = [];
  const seenUsers = new Set<string>();
  const duplicateUsers: string[] = [];
  const seenTargets = new Set<string>();
  const duplicateTargets: string[] = [];

  for (const entry of plan.entries) {
    if (!present(entry.userId)) throw new Error('membership handover: missing userId');
    if (!present(entry.fromHolderId) || !present(entry.toHolderId)) {
      throw new Error('membership handover: missing holder');
    }
    if (!(MEMBERSHIP_TIERS as readonly string[]).includes(entry.tierBefore)) {
      throw new Error('membership handover: unknown tierBefore');
    }
    if (!(MEMBERSHIP_TIERS as readonly string[]).includes(entry.tierAfter)) {
      throw new Error('membership handover: unknown tierAfter');
    }
    if (seenUsers.has(entry.userId)) duplicateUsers.push(entry.userId);
    seenUsers.add(entry.userId);
    const targetKey = `${entry.userId}->${entry.toHolderId}`;
    if (seenTargets.has(targetKey)) duplicateTargets.push(entry.userId);
    seenTargets.add(targetKey);
    byTier[entry.tierBefore] += 1;
    if (entry.fromHolderId === entry.toHolderId) sameHolder.push(entry.userId);
    if (entry.tierBefore !== entry.tierAfter) tierChanged.push(entry.userId);
    if (entry.tierBefore !== 'free') {
      paidEntries.push(entry.userId);
      if (!present(entry.priorEntitlementRef)) {
        missingPriorEntitlement.push(entry.userId);
      }
      if (!entry.expiresBefore || !entry.expiresAfter) {
        expiryExtended.push(entry.userId);
      } else if (
        parseTime(entry.expiresAfter, 'expiresAfter') >
        parseTime(entry.expiresBefore, 'expiresBefore')
      ) {
        expiryExtended.push(entry.userId);
      }
    } else if (entry.expiresAfter && !entry.expiresBefore) {
      expiryExtended.push(entry.userId);
    }
    if (entry.tierBefore === 'high') highEntries.push(entry.userId);
    if (!present(entry.releaseConsentRef)) missingReleaseConsent.push(entry.userId);
    if (!present(entry.acceptConsentRef)) missingAcceptConsent.push(entry.userId);
    if (entry.switchesPreserved !== true && !present(entry.switchChangesDeclaredRef)) {
      switchesNotPreserved.push(entry.userId);
    }
    if (!present(entry.evidenceRef)) blockers.push(`missing-entry-evidence:${entry.userId}`);
  }

  if ((paidEntries.length > 0 || highEntries.length > 0) &&
      !present(plan.commanderApprovalRef)) {
    blockers.push('missing-commander-approval');
  }
  if (sameHolder.length > 0) blockers.push('same-holder');
  if (tierChanged.length > 0) blockers.push('tier-changed');
  if (expiryExtended.length > 0) blockers.push('expiry-extended');
  if (missingReleaseConsent.length > 0) blockers.push('missing-release-consent');
  if (missingAcceptConsent.length > 0) blockers.push('missing-accept-consent');
  if (missingPriorEntitlement.length > 0) blockers.push('missing-prior-entitlement');
  if (switchesNotPreserved.length > 0) blockers.push('switches-not-preserved');
  if (duplicateUsers.length > 0) blockers.push('duplicate-users');
  if (duplicateTargets.length > 0) blockers.push('duplicate-targets');

  const fingerprint = membershipHandoverFingerprint(plan.entries);
  if (plan.declaredTotal !== undefined && plan.declaredTotal !== null &&
      plan.declaredTotal !== plan.entries.length) {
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
    handoverId: plan.handoverId,
    enabled,
    total: plan.entries.length,
    byTier,
    paidEntries,
    highEntries,
    sameHolder,
    tierChanged,
    expiryExtended,
    missingReleaseConsent,
    missingAcceptConsent,
    missingPriorEntitlement,
    switchesNotPreserved,
    duplicateUsers,
    duplicateTargets,
    blockers,
    fingerprint,
    handoverReady: enabled && ready,
    passed: enabled && ready,
    deleteImmediately: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertMembershipHandoverReady(
  plan: MembershipHandoverPlan,
  options: MembershipHandoverOptions = {},
): MembershipHandoverVerdict {
  const verdict = evaluateMembershipHandover(plan, options);
  if (!verdict.handoverReady) {
    throw new Error(
      `membership handover not ready: ${verdict.blockers.join(',') || 'disabled'}`,
    );
  }
  return verdict;
}
