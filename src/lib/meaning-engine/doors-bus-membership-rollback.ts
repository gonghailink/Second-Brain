// 意义引擎总线会员回滚片 · 新功能(liudi-new-s6w93-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员回滚口径模型(变更失败后整批退回变更前状态),不真收费、
//   不真退费、不碰 D1、不部署、不真回滚任何用户。回滚计划备齐
//   ≠已回滚≠已退费≠已开通售卖,金额不出现不计算,price=null。
// - 与迁移/导入/升降档片分工:那些片管变更怎么进,本片管变更
//   出事后怎么退——绑死原变更、变更前快照、回滚截止、逐用户
//   恢复档对版。用户权限=用户 AI 权限,同一开关,回滚同退;
//   运营代回滚须批准证据,不悄悄批量改人档位。
// - 快照先行:无变更前快照/快照未核验/快照晚于原变更恒挡,
//   没留底不许声称能回滚;回滚不删数据(deleteImmediately=false),
//   先恢复档位与开关,删除走生命周期口径。
// - 恢复档不悄悄变:恢复档须与快照档声明对版;恢复档低于当前档
//   须用户通知证据,恢复到付费档须原权益证据,不借回滚悄悄
//   降档,也不借回滚悄悄开通付费档;涉及付费档须退费裁定引用
//   (退费走退费片,本片不退费、不重复收费)。
// - 回滚截止硬门:过了原变更的回滚截止恒挡,延期须指挥官批准
//   证据;安全原因回滚须指挥官批准;先干跑后回滚,回滚窗未过期
//   才许声称可回滚;幂等键必填防重复回滚双退。
// - 逐用户点名、重复用户不双计;声明总数/逐恢复档数/指纹须与
//   明细重算全等,空批恒不通过;单批超上限挡下分批。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 档位序:只用于判恢复档是否低于当前档,不作价格/权益数值。 */
export const MEMBERSHIP_ROLLBACK_TIER_RANK: Record<MembershipTier, number> = {
  free: 0,
  entry: 1,
  mid: 2,
  high: 3,
};

/** 可回滚的原变更种类登记:种类外不自创。 */
export const MEMBERSHIP_ROLLBACK_CHANGE_KINDS = [
  'migration',
  'import',
  'upgrade',
  'downgrade',
  'switch-change',
] as const;
export type MembershipRollbackChangeKind =
  (typeof MEMBERSHIP_ROLLBACK_CHANGE_KINDS)[number];

/** 回滚原因登记:security 须指挥官批准。 */
export const MEMBERSHIP_ROLLBACK_REASONS = [
  'cutover-failed',
  'data-mismatch',
  'user-complaint',
  'operator-error',
  'security',
] as const;
export type MembershipRollbackReason =
  (typeof MEMBERSHIP_ROLLBACK_REASONS)[number];

/** 回滚发起方登记:本人/用户 AI 同一权限;运营代回滚须批准证据。 */
export const MEMBERSHIP_ROLLBACK_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipRollbackRequester =
  (typeof MEMBERSHIP_ROLLBACK_REQUESTERS)[number];

/** 一名待回滚会员:只记档位与证据引用,不记金额、不带敏感字段。 */
export interface MembershipRollbackEntry {
  userId: string;
  /** 当前档(变更后):与恢复档相同即无须回滚,逐件点名。 */
  currentTier: MembershipTier;
  /** 快照里的变更前档:恢复档须与它全等,不对版恒挡。 */
  snapshotTier: MembershipTier;
  /** 回滚目标档:低于当前档须通知证据,付费须原权益证据。 */
  restoreTier: MembershipTier;
  /** 恢复档低于当前档时的用户通知证据。 */
  userNoticeRef?: string | null;
  /** 恢复到付费档时的原权益证据(变更前本就有,不新开通)。 */
  priorEntitlementRef?: string | null;
  /** 开关恢复声明:回滚须明示恢复变更前开关,不悄悄改开关。 */
  switchesRestored?: boolean;
  evidenceRef?: string | null;
}

/** 回滚计划表头:原变更/快照/原因/截止/干跑/回滚窗/声明数/指纹。 */
export interface MembershipRollbackPlan {
  rollbackId: string;
  /** 绑死的原变更:无原变更引用不回滚,不凭空改档。 */
  changeId?: string | null;
  changeKind?: MembershipRollbackChangeKind;
  changeCompletedAt?: string | null;
  reason?: MembershipRollbackReason;
  /** 触发证据:回滚须有据,不口头回滚。 */
  triggerEvidenceRef?: string | null;
  requestedBy?: MembershipRollbackRequester;
  /** 运营代回滚批准证据;requestedBy=operator 时必填。 */
  operatorApprovalRef?: string | null;
  /** 指挥官批准证据:security 原因或过截止延期时必填。 */
  commanderApprovalRef?: string | null;
  requestedAt: string;
  /** 变更前快照引用/时刻/核验证据:没留底不许声称能回滚。 */
  snapshotRef?: string | null;
  snapshotTakenAt?: string | null;
  snapshotVerifiedRef?: string | null;
  /** 原变更的回滚截止:过了恒挡,延期须指挥官批准。 */
  rollbackDeadline?: string | null;
  /** 先干跑后回滚:干跑证据与时刻缺一不采信。 */
  dryRunEvidenceRef?: string | null;
  dryRunCompletedAt?: string | null;
  /** 回滚窗 [rollbackStart, rollbackEnd):窗外不许声称可回滚。 */
  rollbackStart: string;
  rollbackEnd: string;
  /** 幂等键:防同一回滚重复执行双退。 */
  idempotencyKey?: string | null;
  /** 涉及付费档时的退费裁定引用:退费走退费片,本片不退费。 */
  refundDecisionRef?: string | null;
  evidenceRef?: string | null;
  declaredTotal?: number | null;
  declaredByRestoreTier?: Partial<Record<MembershipTier, number>> | null;
  declaredFingerprint?: string | null;
  entries: readonly MembershipRollbackEntry[];
}

export interface MembershipRollbackConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,备回滚/断言直接抛。 */
  enabled?: boolean;
  /** 单批用户上限(可配,数值不写死;默认只是口径起点)。 */
  maxEntries?: number;
}

export interface MembershipRollbackEvaluation {
  rollbackId: string;
  changeId: string | null;
  total: number;
  byRestoreTier: Record<MembershipTier, number>;
  /** 当前档已等于恢复档、无须回滚的用户逐件点名。 */
  noOpUserIds: string[];
  /** 恢复档与快照档不对版的用户逐件点名。 */
  snapshotMismatchUserIds: string[];
  /** 恢复档低于当前档且无通知证据的用户逐件点名。 */
  silentDowngradeUserIds: string[];
  /** 恢复到付费档且无原权益证据的用户逐件点名。 */
  paidRestoreWithoutEntitlementUserIds: string[];
  /** 涉及付费档(当前或恢复)的用户逐件点名:无退费裁定恒挡。 */
  paidInvolvedUserIds: string[];
  /** 开关未声明恢复的用户逐件点名。 */
  switchesNotRestoredUserIds: string[];
  duplicateUserIds: string[];
  requestedByUserAi: boolean;
  samePermissionForUserAndAi: true;
  /** 是否已过回滚截止;截止坏/无截止恒 true 不垫新鲜。 */
  deadlinePassed: boolean;
  /** 回滚窗是否已过期;窗坏/无窗恒 true 不垫新鲜。 */
  windowExpired: boolean;
  problems: string[];
  /** 备齐只代表计划口径备齐,不代表已真回滚/已恢复权益。 */
  rollbackReady: boolean;
  /** 本片永不真回滚:已回滚恒 false。 */
  rolledBack: false;
  /** 回滚不删数据,先恢复档位与开关。 */
  deleteImmediately: false;
  rollbackAmount: null;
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

function emptyByTier(): Record<MembershipTier, number> {
  return { free: 0, entry: 0, mid: 0, high: 0 };
}

/**
 * 回滚计划指纹:表头+逐用户按 userId 排序后全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一笔/表头字段指纹即变。
 */
export function computeMembershipRollbackFingerprint(
  plan: MembershipRollbackPlan,
): string {
  const head = [
    plan.rollbackId,
    plan.changeId ?? '',
    plan.changeKind ?? '',
    plan.changeCompletedAt ?? '',
    plan.reason ?? '',
    plan.triggerEvidenceRef ?? '',
    plan.requestedBy ?? 'user',
    plan.operatorApprovalRef ?? '',
    plan.commanderApprovalRef ?? '',
    plan.requestedAt,
    plan.snapshotRef ?? '',
    plan.snapshotTakenAt ?? '',
    plan.snapshotVerifiedRef ?? '',
    plan.rollbackDeadline ?? '',
    plan.dryRunEvidenceRef ?? '',
    plan.dryRunCompletedAt ?? '',
    plan.rollbackStart,
    plan.rollbackEnd,
    plan.idempotencyKey ?? '',
    plan.refundDecisionRef ?? '',
    plan.evidenceRef ?? '',
  ].join('|');
  const body = [...plan.entries]
    .sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0))
    .map((e) =>
      [
        e.userId,
        e.currentTier,
        e.snapshotTier,
        e.restoreTier,
        e.userNoticeRef ?? '',
        e.priorEntitlementRef ?? '',
        e.switchesRestored === true ? 'restored' : 'not-restored',
        e.evidenceRef ?? '',
      ].join('|'),
    )
    .join(';');
  const payload = `${head}#${body}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 回滚计划判定(只读):绑原变更、种类/原因/发起方登记、触发证据、
 * 运营/指挥官批准分级、快照先行且已核验、回滚截止、干跑先行、
 * 回滚窗合法未过期、幂等键、逐用户恢复档对快照/不悄悄降档/
 * 付费恢复原权益/开关恢复、付费涉及退费裁定、声明数对版、指纹
 * 对版、单批上限逐项核;任一不过逐项点名、rollbackReady 恒
 * false。空批恒不通过。now 未注入时以 requestedAt 判过期。
 */
export function evaluateMembershipRollback(
  plan: MembershipRollbackPlan,
  config: MembershipRollbackConfig = {},
  now?: string,
): MembershipRollbackEvaluation {
  const problems: string[] = [];
  const byRestoreTier = emptyByTier();
  const noOpUserIds: string[] = [];
  const snapshotMismatchUserIds: string[] = [];
  const silentDowngradeUserIds: string[] = [];
  const paidRestoreWithoutEntitlementUserIds: string[] = [];
  const paidInvolvedUserIds: string[] = [];
  const switchesNotRestoredUserIds: string[] = [];
  const duplicateUserIds: string[] = [];

  if (!plan.rollbackId) problems.push('missing-rollback-id');
  if (!plan.changeId) problems.push('missing-change-id');
  if (!plan.changeKind) {
    problems.push('missing-change-kind');
  } else if (!(MEMBERSHIP_ROLLBACK_CHANGE_KINDS as readonly string[]).includes(plan.changeKind)) {
    problems.push(`unknown-change-kind:${String(plan.changeKind)}`);
  }
  if (!plan.reason) {
    problems.push('missing-reason');
  } else if (!(MEMBERSHIP_ROLLBACK_REASONS as readonly string[]).includes(plan.reason)) {
    problems.push(`unknown-reason:${String(plan.reason)}`);
  }
  if (plan.reason === 'security' && !plan.commanderApprovalRef) {
    problems.push('security-without-commander-approval');
  }
  if (!plan.triggerEvidenceRef) problems.push('missing-trigger-evidence');
  if (!plan.evidenceRef) problems.push('missing-evidence');
  if (!plan.idempotencyKey) problems.push('missing-idempotency-key');
  const requestedBy = plan.requestedBy ?? 'user';
  if (!(MEMBERSHIP_ROLLBACK_REQUESTERS as readonly string[]).includes(requestedBy)) {
    problems.push(`unknown-requester:${String(requestedBy)}`);
  }
  if (requestedBy === 'operator' && !plan.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }

  const requestedAt = parseTime(plan.requestedAt);
  if (requestedAt === null) problems.push('bad-requested-at');
  const changeCompletedAt = parseTime(plan.changeCompletedAt);
  if (!plan.changeCompletedAt) {
    problems.push('missing-change-completed-at');
  } else if (changeCompletedAt === null) {
    problems.push('bad-change-completed-at');
  } else if (requestedAt !== null && requestedAt < changeCompletedAt) {
    problems.push('rollback-before-change-completed');
  }

  // 快照先行:引用/时刻/核验三齐,快照不得晚于原变更完成。
  const snapshotTakenAt = parseTime(plan.snapshotTakenAt);
  if (!plan.snapshotRef) problems.push('missing-snapshot');
  if (!plan.snapshotVerifiedRef) problems.push('snapshot-not-verified');
  if (!plan.snapshotTakenAt) {
    problems.push('missing-snapshot-time');
  } else if (snapshotTakenAt === null) {
    problems.push('bad-snapshot-time');
  } else if (changeCompletedAt !== null && snapshotTakenAt > changeCompletedAt) {
    problems.push('snapshot-after-change');
  }

  const nowMs = parseTime(now) ?? requestedAt;
  // 回滚截止硬门:无截止/坏截止恒判已过;过截止须指挥官批准延期。
  const rollbackDeadline = parseTime(plan.rollbackDeadline);
  let deadlinePassed = true;
  if (!plan.rollbackDeadline) {
    problems.push('missing-rollback-deadline');
  } else if (rollbackDeadline === null) {
    problems.push('bad-rollback-deadline');
  } else if (nowMs !== null && nowMs > rollbackDeadline) {
    if (plan.commanderApprovalRef) {
      deadlinePassed = false;
    } else {
      problems.push('rollback-deadline-passed');
    }
  } else {
    deadlinePassed = false;
  }

  const rollbackStart = parseTime(plan.rollbackStart);
  const rollbackEnd = parseTime(plan.rollbackEnd);
  if (rollbackStart === null) problems.push('bad-rollback-start');
  if (rollbackEnd === null) problems.push('bad-rollback-end');
  if (rollbackStart !== null && rollbackEnd !== null && rollbackEnd <= rollbackStart) {
    problems.push('rollback-window-not-positive');
  }
  if (requestedAt !== null && rollbackStart !== null && rollbackStart < requestedAt) {
    problems.push('rollback-window-before-request');
  }
  let windowExpired = true;
  if (rollbackEnd !== null && nowMs !== null) {
    if (nowMs >= rollbackEnd) {
      problems.push('rollback-window-expired');
    } else {
      windowExpired = false;
    }
  }

  // 先干跑后回滚:干跑证据+时刻双齐,且干跑完成不晚于回滚窗开始。
  const dryRunAt = parseTime(plan.dryRunCompletedAt);
  if (!plan.dryRunEvidenceRef) problems.push('missing-dry-run-evidence');
  if (!plan.dryRunCompletedAt) {
    problems.push('missing-dry-run-time');
  } else if (dryRunAt === null) {
    problems.push('bad-dry-run-time');
  } else if (rollbackStart !== null && dryRunAt > rollbackStart) {
    problems.push('dry-run-after-rollback-start');
  }

  const maxEntries = config.maxEntries ?? 500;
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    problems.push('bad-max-entries');
  } else if (plan.entries.length > maxEntries) {
    problems.push(`over-max-entries:${plan.entries.length}>${maxEntries}`);
  }
  if (plan.entries.length === 0) problems.push('empty-batch');

  const seen = new Set<string>();
  for (const e of plan.entries) {
    if (!e.userId) {
      problems.push('missing-user-id');
      continue;
    }
    if (seen.has(e.userId)) duplicateUserIds.push(e.userId);
    seen.add(e.userId);
    if (!e.evidenceRef) problems.push(`missing-entry-evidence:${e.userId}`);
    if (e.switchesRestored !== true) switchesNotRestoredUserIds.push(e.userId);
    const tiersOk =
      (MEMBERSHIP_TIERS as readonly string[]).includes(e.currentTier) &&
      (MEMBERSHIP_TIERS as readonly string[]).includes(e.snapshotTier) &&
      (MEMBERSHIP_TIERS as readonly string[]).includes(e.restoreTier);
    if (!tiersOk) {
      problems.push(`unknown-tier:${e.userId}`);
      continue;
    }
    byRestoreTier[e.restoreTier] += 1;
    if (e.currentTier === e.restoreTier) noOpUserIds.push(e.userId);
    if (e.restoreTier !== e.snapshotTier) snapshotMismatchUserIds.push(e.userId);
    if (
      MEMBERSHIP_ROLLBACK_TIER_RANK[e.restoreTier] <
        MEMBERSHIP_ROLLBACK_TIER_RANK[e.currentTier] &&
      !e.userNoticeRef
    ) {
      silentDowngradeUserIds.push(e.userId);
    }
    if (e.restoreTier !== 'free' && !e.priorEntitlementRef) {
      paidRestoreWithoutEntitlementUserIds.push(e.userId);
    }
    if (e.currentTier !== 'free' || e.restoreTier !== 'free') {
      paidInvolvedUserIds.push(e.userId);
    }
  }
  if (duplicateUserIds.length > 0) {
    problems.push(`duplicate-users:${duplicateUserIds.join(',')}`);
  }
  if (noOpUserIds.length > 0) problems.push(`no-op-users:${noOpUserIds.join(',')}`);
  if (snapshotMismatchUserIds.length > 0) {
    problems.push(`snapshot-mismatch:${snapshotMismatchUserIds.join(',')}`);
  }
  if (silentDowngradeUserIds.length > 0) {
    problems.push(`silent-downgrade:${silentDowngradeUserIds.join(',')}`);
  }
  if (paidRestoreWithoutEntitlementUserIds.length > 0) {
    problems.push(
      `paid-restore-without-entitlement:${paidRestoreWithoutEntitlementUserIds.join(',')}`,
    );
  }
  if (switchesNotRestoredUserIds.length > 0) {
    problems.push(`switches-not-restored:${switchesNotRestoredUserIds.join(',')}`);
  }
  if (paidInvolvedUserIds.length > 0 && !plan.refundDecisionRef) {
    problems.push(`paid-involved-without-refund-decision:${paidInvolvedUserIds.join(',')}`);
  }

  if (plan.declaredTotal === null || plan.declaredTotal === undefined) {
    problems.push('missing-declared-total');
  } else if (plan.declaredTotal !== plan.entries.length) {
    problems.push(`declared-total-mismatch:${plan.declaredTotal}!=${plan.entries.length}`);
  }
  if (!plan.declaredByRestoreTier) {
    problems.push('missing-declared-by-restore-tier');
  } else {
    for (const tier of MEMBERSHIP_TIERS) {
      const declared = plan.declaredByRestoreTier[tier];
      if (declared === undefined) {
        problems.push(`missing-declared-tier:${tier}`);
      } else if (declared !== byRestoreTier[tier]) {
        problems.push(`declared-tier-mismatch:${tier}:${declared}!=${byRestoreTier[tier]}`);
      }
    }
  }
  if (!plan.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (plan.declaredFingerprint !== computeMembershipRollbackFingerprint(plan)) {
    problems.push('fingerprint-mismatch');
  }

  const rollbackReady = config.enabled === true && problems.length === 0;
  return {
    rollbackId: plan.rollbackId,
    changeId: plan.changeId ?? null,
    total: plan.entries.length,
    byRestoreTier,
    noOpUserIds,
    snapshotMismatchUserIds,
    silentDowngradeUserIds,
    paidRestoreWithoutEntitlementUserIds,
    paidInvolvedUserIds,
    switchesNotRestoredUserIds,
    duplicateUserIds,
    requestedByUserAi: requestedBy === 'user-ai',
    samePermissionForUserAndAi: true,
    deadlinePassed,
    windowExpired,
    problems,
    rollbackReady,
    rolledBack: false,
    deleteImmediately: false,
    rollbackAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言回滚计划备齐:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipRollbackReady(
  plan: MembershipRollbackPlan,
  config: MembershipRollbackConfig = {},
  now?: string,
): MembershipRollbackEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership rollback disabled (fail-closed)');
  }
  const ev = evaluateMembershipRollback(plan, config, now);
  if (!ev.rollbackReady) {
    throw new Error(`membership rollback not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
