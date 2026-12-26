// 意义引擎总线会员修复片 · 新功能(liudi-new-s6w97-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员记录发现不一致后的修复口径模型,不真收费、不碰 D1、不部署、
//   不真改任何用户记录。修复备齐≠已修复≠已收费≠已开通售卖≠
//   已送达≠闭环,金额不出现不计算,price=null 未定价。
// - 与对差/审计/对账/回滚/快照片分工:对差管两照变了什么,审计管
//   抽样对账,对账管账实核对,回滚管整批退回变更前,快照管留底;
//   本片管逐户逐项把错的会员记录修回有据状态——每件修复须有
//   来源发现(对差/审计/对账引用),无发现不许凭空改记录。用户
//   权限=用户 AI 权限,同一会员记录同一开关,一户一件不另开
//   AI 件双修。
// - 修前硬门:修复前快照引用+核验证据、干跑证据、回滚预案、
//   幂等键四齐才谈得上修复;干跑须在执行窗前,执行窗过期恒挡,
//   过期重走干跑不许拿旧干跑套新窗。修复不删数据
//   (deleteImmediately=false),先修档位/状态/开关/到期留底。
// - 不悄悄改:降档/关开关/转 suspended 或 expired 须用户通知
//   证据或指挥官批准证据;升入付费档/补建付费记录须原权益证据,
//   不借修复悄悄开通付费档;补建记录须指挥官批准。运营代修须
//   批准证据,本人/用户 AI 同一权限同一开关。
// - 修后独立核验:核验人不得是修复人,须证据且不早于执行时刻;
//   未执行明标 pendingApply、已执行未核验明标 awaitingVerification,
//   不冒充已修好。声明总数/逐种类数/指纹与明细重算全等
//   (FNV-1a 轻哈希,明标不冒充密码学签名),改明细不改声明
//   即对不上。空批恒不通过,单批超上限挡下分批。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';
import {
  MEMBERSHIP_SNAPSHOT_STATUSES,
  type MembershipSnapshotStatus,
} from './doors-bus-membership-snapshot';

export type { MembershipTier, MembershipSnapshotStatus };

/** 修复种类登记:种类外不自创,一件只修一类不一致。 */
export const MEMBERSHIP_REPAIR_KINDS = [
  'tier-mismatch',
  'status-mismatch',
  'switch-mismatch',
  'expiry-mismatch',
  'missing-entitlement',
  'missing-record',
  'duplicate-record',
  'ledger-seq-mismatch',
] as const;
export type MembershipRepairKind = (typeof MEMBERSHIP_REPAIR_KINDS)[number];

/** 修复来源登记:无来源发现不许凭空改记录。 */
export const MEMBERSHIP_REPAIR_SOURCES = [
  'diff',
  'audit',
  'reconcile',
  'user-report',
  'commander-order',
] as const;
export type MembershipRepairSource = (typeof MEMBERSHIP_REPAIR_SOURCES)[number];

/** 恒禁字段:修复件只记档位/状态/开关/证据引用,不带凭证与支付工具。 */
export const MEMBERSHIP_REPAIR_FORBIDDEN_FIELDS = [
  'credential',
  'password',
  'apiKey',
  'accessToken',
  'paymentInstrument',
  'amount',
] as const;

/** 修复前后一户状态钉值:缺记录时 before 为 null,不垫假值。 */
export interface MembershipRepairState {
  tier: MembershipTier;
  status: MembershipSnapshotStatus;
  switchEnabled: boolean;
  expiresAt?: string | null;
  entitlementRef?: string | null;
  ledgerSeq?: number | null;
}

export interface MembershipRepairCase {
  caseId: string;
  userId: string;
  kind: MembershipRepairKind;
  source: MembershipRepairSource;
  /** 来源发现引用:对差/审计/对账/用户报告/指挥官令的证据引用。 */
  findingRef?: string | null;
  before: MembershipRepairState | null;
  after: MembershipRepairState | null;
  reason?: string | null;
  evidenceRef?: string | null;
  /** 降档/关开关/转停用过期:用户通知证据。 */
  userNoticeRef?: string | null;
  /** 指挥官批准证据:补建记录/无通知不利修复/security 类必填。 */
  commanderApprovalRef?: string | null;
  appliedAt?: string | null;
  appliedEvidenceRef?: string | null;
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  verificationEvidenceRef?: string | null;
  [key: string]: unknown;
}

export interface MembershipRepairBatch {
  repairId: string;
  discoveredAt: string;
  plannedAt: string;
  evidenceRef?: string | null;
  repairerId?: string | null;
  operatorApprovalRef?: string | null;
  /** 修前快照引用+核验证据:没留底不许声称能修复。 */
  preRepairSnapshotRef?: string | null;
  preRepairSnapshotVerifiedRef?: string | null;
  dryRunAt?: string | null;
  dryRunEvidenceRef?: string | null;
  rollbackPlanRef?: string | null;
  idempotencyKey?: string | null;
  /** 执行窗截止:过期恒挡,重走干跑。 */
  applyWindowEndsAt: string;
  cases: MembershipRepairCase[];
  declaredTotal?: number | null;
  declaredByKind?: Partial<Record<MembershipRepairKind, number>> | null;
  declaredFingerprint?: string | null;
}

export interface MembershipRepairConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,断言直接抛。 */
  enabled?: boolean;
  /** 单批修复件数上限(可配,数值不写死;默认只是口径起点)。 */
  maxCases?: number;
}

export interface MembershipRepairEvaluation {
  repairId: string;
  total: number;
  byKind: Record<MembershipRepairKind, number>;
  pendingApplyCaseIds: string[];
  awaitingVerificationCaseIds: string[];
  verifiedCaseIds: string[];
  fingerprint: string;
  problems: string[];
  /** 修复计划备齐可执行;备齐≠已执行≠已核验≠已收费。 */
  repairReady: boolean;
  /** 全部已执行且独立核验齐;核验齐≠验收≠闭环。 */
  verifiedComplete: boolean;
  deleteImmediately: false;
  sameRecordForUserAndAi: true;
  repairAmount: null;
  charged: false;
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

function tierRank(tier: MembershipTier): number {
  return MEMBERSHIP_TIERS.indexOf(tier);
}

function stateKey(s: MembershipRepairState | null): string {
  if (!s) return 'null';
  return [
    s.tier,
    s.status,
    s.switchEnabled ? 'on' : 'off',
    s.expiresAt ?? '',
    s.entitlementRef ?? '',
    s.ledgerSeq ?? '',
  ].join('|');
}

/**
 * 修复指纹:表头+逐件排序全字段 FNV-1a 轻哈希(明标不冒充
 * 密码学签名)。改任一件/证据指纹即变,逐件顺序无关。
 */
export function computeMembershipRepairFingerprint(
  batch: MembershipRepairBatch,
): string {
  const rows = [...batch.cases]
    .sort((a, b) => a.caseId.localeCompare(b.caseId))
    .map((c) =>
      [
        c.caseId,
        c.userId,
        c.kind,
        c.source,
        c.findingRef ?? '',
        stateKey(c.before),
        stateKey(c.after),
        c.reason ?? '',
        c.evidenceRef ?? '',
        c.userNoticeRef ?? '',
        c.commanderApprovalRef ?? '',
      ].join('|'),
    );
  const payload = [
    batch.repairId,
    batch.discoveredAt,
    batch.plannedAt,
    batch.evidenceRef ?? '',
    batch.repairerId ?? '',
    batch.preRepairSnapshotRef ?? '',
    batch.dryRunEvidenceRef ?? '',
    batch.rollbackPlanRef ?? '',
    batch.idempotencyKey ?? '',
    batch.applyWindowEndsAt,
    ...rows,
  ].join('\n');
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function checkState(
  label: 'before' | 'after',
  c: MembershipRepairCase,
  s: MembershipRepairState,
  problems: string[],
): void {
  if (!(MEMBERSHIP_TIERS as readonly string[]).includes(s.tier)) {
    problems.push(`unknown-tier:${label}:${c.caseId}`);
  }
  if (!(MEMBERSHIP_SNAPSHOT_STATUSES as readonly string[]).includes(s.status)) {
    problems.push(`unknown-status:${label}:${c.caseId}`);
  }
  if (typeof s.switchEnabled !== 'boolean') {
    problems.push(`switch-state-unknown:${label}:${c.caseId}`);
  }
}

/**
 * 修复判定(只读):表头时序/修前四门/运营批准、逐件来源发现/
 * 前后状态/不利修复通知或批准/付费权益/补建批准/无操作修复/
 * 同户同类重复与同字段冲突、执行与独立核验时序、声明数与
 * 指纹对版逐项核;任一不过逐项点名、repairReady 恒 false。
 * now 未注入时以 plannedAt 判执行窗与未来。
 */
export function evaluateMembershipRepair(
  batch: MembershipRepairBatch,
  config: MembershipRepairConfig = {},
  now?: string,
): MembershipRepairEvaluation {
  const problems: string[] = [];
  if (!batch.repairId) problems.push('missing-repair-id');
  if (!batch.evidenceRef) problems.push('missing-evidence');
  if (!batch.repairerId) problems.push('missing-repairer-id');
  if (batch.repairerId === 'operator' && !batch.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }
  if (!batch.preRepairSnapshotRef) problems.push('missing-pre-repair-snapshot');
  if (!batch.preRepairSnapshotVerifiedRef) {
    problems.push('missing-pre-repair-snapshot-verification');
  }
  if (!batch.dryRunEvidenceRef) problems.push('missing-dry-run-evidence');
  if (!batch.rollbackPlanRef) problems.push('missing-rollback-plan');
  if (!batch.idempotencyKey) problems.push('missing-idempotency-key');

  const discoveredAt = parseTime(batch.discoveredAt);
  const plannedAt = parseTime(batch.plannedAt);
  const dryRunAt = parseTime(batch.dryRunAt);
  const windowEndsAt = parseTime(batch.applyWindowEndsAt);
  if (discoveredAt === null) problems.push('bad-discovered-at');
  if (plannedAt === null) problems.push('bad-planned-at');
  if (batch.dryRunAt && dryRunAt === null) problems.push('bad-dry-run-at');
  if (!batch.dryRunAt) problems.push('missing-dry-run-at');
  if (windowEndsAt === null) problems.push('bad-apply-window-ends-at');
  if (discoveredAt !== null && plannedAt !== null && plannedAt < discoveredAt) {
    problems.push('planned-before-discovered');
  }
  if (plannedAt !== null && dryRunAt !== null && dryRunAt < plannedAt) {
    problems.push('dry-run-before-planned');
  }
  if (dryRunAt !== null && windowEndsAt !== null && dryRunAt > windowEndsAt) {
    problems.push('dry-run-after-apply-window');
  }
  const nowMs = parseTime(now) ?? plannedAt;
  if (now !== undefined && parseTime(now) === null) problems.push('bad-now');
  if (plannedAt !== null && nowMs !== null && plannedAt > nowMs) {
    problems.push('planned-in-future');
  }

  const maxCases = config.maxCases ?? 500;
  if (!Number.isInteger(maxCases) || maxCases <= 0) {
    problems.push('bad-max-cases');
  } else if (batch.cases.length > maxCases) {
    problems.push(`over-max-cases:${batch.cases.length}>${maxCases}`);
  }
  if (batch.cases.length === 0) problems.push('empty-batch');

  const byKind = Object.fromEntries(
    MEMBERSHIP_REPAIR_KINDS.map((k) => [k, 0]),
  ) as Record<MembershipRepairKind, number>;
  const seenCaseIds = new Set<string>();
  const seenUserKind = new Set<string>();
  // 同户同字段修复目标冲突:两件把同一字段修向不同值逐件点名。
  const fieldTargets = new Map<string, string>();
  const pendingApplyCaseIds: string[] = [];
  const awaitingVerificationCaseIds: string[] = [];
  const verifiedCaseIds: string[] = [];

  for (const c of batch.cases) {
    if (!c.caseId) problems.push('missing-case-id');
    else if (seenCaseIds.has(c.caseId)) problems.push(`duplicate-case:${c.caseId}`);
    else seenCaseIds.add(c.caseId);
    if (!c.userId) problems.push(`missing-user-id:${c.caseId}`);
    const kindOk = (MEMBERSHIP_REPAIR_KINDS as readonly string[]).includes(c.kind);
    if (!kindOk) problems.push(`unknown-kind:${c.caseId}`);
    else byKind[c.kind] += 1;
    if (!(MEMBERSHIP_REPAIR_SOURCES as readonly string[]).includes(c.source)) {
      problems.push(`unknown-source:${c.caseId}`);
    }
    if (!c.findingRef) problems.push(`missing-finding:${c.caseId}`);
    if (!c.reason) problems.push(`missing-reason:${c.caseId}`);
    if (!c.evidenceRef) problems.push(`missing-case-evidence:${c.caseId}`);
    for (const f of MEMBERSHIP_REPAIR_FORBIDDEN_FIELDS) {
      if (c[f] !== undefined && c[f] !== null) {
        problems.push(`forbidden-field:${f}:${c.caseId}`);
      }
    }
    const userKind = `${c.userId}:${c.kind}`;
    if (seenUserKind.has(userKind)) {
      problems.push(`duplicate-user-kind:${c.userId}:${c.kind}`);
    } else seenUserKind.add(userKind);

    // 前后状态形:缺记录修复 before 恒 null、after 必有;其余两边必有,
    // 删记录不走修复(不删数据),after 为 null 恒挡。
    if (c.kind === 'missing-record') {
      if (c.before !== null) problems.push(`missing-record-with-before:${c.caseId}`);
      if (!c.after) problems.push(`missing-after:${c.caseId}`);
      if (!c.commanderApprovalRef) {
        problems.push(`missing-record-without-commander-approval:${c.caseId}`);
      }
    } else {
      if (!c.before) problems.push(`missing-before:${c.caseId}`);
      if (!c.after) problems.push(`missing-after:${c.caseId}`);
    }
    if (c.before) checkState('before', c, c.before, problems);
    if (c.after) checkState('after', c, c.after, problems);
    if (c.before && c.after && stateKey(c.before) === stateKey(c.after)) {
      problems.push(`no-op-repair:${c.caseId}`);
    }

    if (c.after) {
      // 付费档修复结果须权益证据+到期,不借修复悄悄开通付费档。
      if (c.after.tier !== 'free') {
        if (!c.after.entitlementRef) {
          problems.push(`paid-after-without-entitlement:${c.caseId}`);
        }
        if (!c.after.expiresAt) problems.push(`paid-after-without-expiry:${c.caseId}`);
      }
      const afterExpiry = parseTime(c.after.expiresAt);
      if (
        c.after.switchEnabled === true &&
        (c.after.status === 'expired' ||
          c.after.status === 'suspended' ||
          (afterExpiry !== null && nowMs !== null && afterExpiry <= nowMs))
      ) {
        problems.push(`after-expired-or-suspended-switch-on:${c.caseId}`);
      }
      // 同字段冲突登记(档位/状态/开关三字段)。
      const fields: Array<[string, string]> = [
        ['tier', c.after.tier],
        ['status', c.after.status],
        ['switch', c.after.switchEnabled ? 'on' : 'off'],
      ];
      for (const [field, value] of fields) {
        const key = `${c.userId}:${field}`;
        const prev = fieldTargets.get(key);
        if (prev !== undefined && prev !== value) {
          problems.push(`conflicting-repair-target:${c.userId}:${field}`);
        } else fieldTargets.set(key, value);
      }
    }

    // 不利修复(降档/关开关/转停用过期)须用户通知或指挥官批准。
    if (c.before && c.after) {
      const adverse =
        tierRank(c.after.tier) < tierRank(c.before.tier) ||
        (c.before.switchEnabled === true && c.after.switchEnabled === false) ||
        ((c.after.status === 'suspended' || c.after.status === 'expired') &&
          c.before.status !== c.after.status);
      if (adverse && !c.userNoticeRef && !c.commanderApprovalRef) {
        problems.push(`adverse-repair-without-notice-or-approval:${c.caseId}`);
      }
    }

    // 执行与核验时序:未执行/待核验如实分列,不冒充已修好。
    const appliedAt = parseTime(c.appliedAt);
    const verifiedAt = parseTime(c.verifiedAt);
    if (c.appliedAt && appliedAt === null) problems.push(`bad-applied-at:${c.caseId}`);
    if (c.verifiedAt && verifiedAt === null) problems.push(`bad-verified-at:${c.caseId}`);
    if (!c.appliedAt) {
      pendingApplyCaseIds.push(c.caseId);
      if (c.verifiedAt || c.verifiedBy || c.verificationEvidenceRef) {
        problems.push(`verified-before-applied:${c.caseId}`);
      }
    } else {
      if (!c.appliedEvidenceRef) problems.push(`missing-applied-evidence:${c.caseId}`);
      if (dryRunAt !== null && appliedAt !== null && appliedAt < dryRunAt) {
        problems.push(`applied-before-dry-run:${c.caseId}`);
      }
      if (windowEndsAt !== null && appliedAt !== null && appliedAt > windowEndsAt) {
        problems.push(`applied-after-window:${c.caseId}`);
      }
      if (appliedAt !== null && nowMs !== null && appliedAt > nowMs) {
        problems.push(`applied-in-future:${c.caseId}`);
      }
      if (!c.verifiedAt && !c.verifiedBy && !c.verificationEvidenceRef) {
        awaitingVerificationCaseIds.push(c.caseId);
      } else if (!c.verifiedAt || !c.verifiedBy || !c.verificationEvidenceRef) {
        problems.push(`incomplete-verification:${c.caseId}`);
        awaitingVerificationCaseIds.push(c.caseId);
      } else {
        if (c.verifiedBy === batch.repairerId) {
          problems.push(`self-verified:${c.caseId}`);
        }
        if (verifiedAt !== null && appliedAt !== null && verifiedAt < appliedAt) {
          problems.push(`verified-before-applied:${c.caseId}`);
        }
        if (verifiedAt !== null && nowMs !== null && verifiedAt > nowMs) {
          problems.push(`verified-in-future:${c.caseId}`);
        }
        verifiedCaseIds.push(c.caseId);
      }
    }
  }

  if (batch.declaredTotal === null || batch.declaredTotal === undefined) {
    problems.push('missing-declared-total');
  } else if (batch.declaredTotal !== batch.cases.length) {
    problems.push(`declared-total-mismatch:${batch.declaredTotal}!=${batch.cases.length}`);
  }
  for (const kind of MEMBERSHIP_REPAIR_KINDS) {
    const declared = batch.declaredByKind?.[kind];
    if (declared === null || declared === undefined) {
      if (byKind[kind] > 0) problems.push(`missing-declared-by-kind:${kind}`);
    } else if (declared !== byKind[kind]) {
      problems.push(`declared-by-kind-mismatch:${kind}:${declared}!=${byKind[kind]}`);
    }
  }

  const fingerprint = computeMembershipRepairFingerprint(batch);
  if (!batch.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (batch.declaredFingerprint !== fingerprint) {
    problems.push('fingerprint-mismatch');
  }

  const repairReady = config.enabled === true && problems.length === 0;
  const verifiedComplete =
    repairReady &&
    batch.cases.length > 0 &&
    verifiedCaseIds.length === batch.cases.length;
  return {
    repairId: batch.repairId,
    total: batch.cases.length,
    byKind,
    pendingApplyCaseIds,
    awaitingVerificationCaseIds,
    verifiedCaseIds,
    fingerprint,
    problems,
    repairReady,
    verifiedComplete,
    deleteImmediately: false,
    sameRecordForUserAndAi: true,
    repairAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言修复计划备齐:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipRepairReady(
  batch: MembershipRepairBatch,
  config: MembershipRepairConfig = {},
  now?: string,
): MembershipRepairEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership repair disabled (fail-closed)');
  }
  const ev = evaluateMembershipRepair(batch, config, now);
  if (!ev.repairReady) {
    throw new Error(`membership repair not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
