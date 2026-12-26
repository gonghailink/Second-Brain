// 意义引擎总线会员迁移片 · 新功能(liudi-new-s6w92-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员迁移口径模型(源系统→目标系统),不真收费、不碰 D1、
//   不部署、不真迁移任何用户。迁移计划备齐≠已迁移≠已收费≠
//   已开通售卖,金额不出现不计算,price=null 未定价。
// - 与导入/导出片分工:导入管单用户数据包入账,导出管本人数据
//   出包;本片管一批会员的迁移计划本身——同意、档位映射、
//   干跑、切换窗、回滚计划、核对数对版。用户权限=用户 AI
//   权限,同一开关;运营代迁须另有批准证据,不悄悄批量迁人。
// - 档位不悄悄降:源档位须显式映射到本系统四档,目标档低于
//   映射档须本人降档同意证据;迁入付费档须批准证据,无批准
//   不许靠迁移悄悄开通付费档,也不许迁移期重复收费(恒不收费)。
// - 先干跑后切换:无干跑证据/干跑晚于切换窗不采信;切换窗
//   须有起止且未过期,窗外不许声称可切换;回滚计划与回滚
//   截止必填,无回滚计划不开迁,回滚截止不得早于切换窗结束。
// - 逐用户同意必填,重复用户逐件点名不双计;声明总数/逐档数/
//   指纹须与明细重算全等,空批恒不通过;单批超上限挡下分批。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 档位序:只用于判目标档是否低于映射档,不作价格/权益数值。 */
export const MEMBERSHIP_MIGRATION_TIER_RANK: Record<MembershipTier, number> = {
  free: 0,
  entry: 1,
  mid: 2,
  high: 3,
};

/** 迁移发起方登记:本人/用户 AI 同一权限;运营代迁须批准证据。 */
export const MEMBERSHIP_MIGRATION_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipMigrationRequester =
  (typeof MEMBERSHIP_MIGRATION_REQUESTERS)[number];

/** 一名待迁会员:只记档位与证据引用,不记金额、不带敏感字段。 */
export interface MembershipMigrationEntry {
  userId: string;
  /** 源系统档位名:须经显式映射才算数,不默认等同本系统档位。 */
  sourceTier: string;
  /** 迁移后目标档:低于映射档须降档同意证据。 */
  targetTier: MembershipTier;
  /** 本人迁移同意证据;无同意不迁,不批量悄悄迁人。 */
  consentEvidenceRef?: string | null;
  /** 目标档低于映射档时的降档同意证据。 */
  downgradeConsentRef?: string | null;
  /** 开关状态保留声明:迁移不悄悄改用户开关,须明示保留。 */
  switchesPreserved?: boolean;
  evidenceRef?: string | null;
}

/** 迁移计划表头:源/目标/发起/干跑/切换窗/回滚/声明数/指纹。 */
export interface MembershipMigrationPlan {
  migrationId: string;
  sourceSystem?: string | null;
  targetSystem?: string | null;
  requestedBy?: MembershipMigrationRequester;
  /** 运营代迁批准证据;requestedBy=operator 时必填。 */
  operatorApprovalRef?: string | null;
  requestedAt: string;
  /** 干跑证据与时刻:先干跑后切换,缺一不采信。 */
  dryRunEvidenceRef?: string | null;
  dryRunCompletedAt?: string | null;
  /** 切换窗 [cutoverStart, cutoverEnd):窗外不许声称可切换。 */
  cutoverStart: string;
  cutoverEnd: string;
  /** 回滚计划证据与回滚截止:无回滚计划不开迁。 */
  rollbackPlanRef?: string | null;
  rollbackDeadline?: string | null;
  /** 迁入付费档的批准证据;批内有付费目标档而无批准恒挡。 */
  paidTierApprovalRef?: string | null;
  /** 计划证据引用;无证据不采信。 */
  evidenceRef?: string | null;
  declaredTotal?: number | null;
  declaredByTargetTier?: Partial<Record<MembershipTier, number>> | null;
  declaredFingerprint?: string | null;
  entries: readonly MembershipMigrationEntry[];
}

export interface MembershipMigrationConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,备迁/断言直接抛。 */
  enabled?: boolean;
  /** 单批用户上限(可配,数值不写死;默认只是口径起点)。 */
  maxEntries?: number;
  /** 源档位→本系统四档显式映射;未映射逐件点名不猜。 */
  tierMapping?: Readonly<Record<string, MembershipTier>>;
}

export interface MembershipMigrationEvaluation {
  migrationId: string;
  sourceSystem: string | null;
  targetSystem: string | null;
  total: number;
  byTargetTier: Record<MembershipTier, number>;
  /** 无本人同意证据的用户逐件点名。 */
  noConsentUserIds: string[];
  /** 源档位未映射的用户逐件点名。 */
  unmappedTierUserIds: string[];
  /** 目标档低于映射档且无降档同意的用户逐件点名。 */
  silentDowngradeUserIds: string[];
  /** 付费目标档用户逐件点名:无批准证据时恒挡。 */
  paidTierUserIds: string[];
  /** 开关未声明保留的用户逐件点名。 */
  switchesNotPreservedUserIds: string[];
  /** 重复出现的用户逐件点名,不双计。 */
  duplicateUserIds: string[];
  requestedByUserAi: boolean;
  samePermissionForUserAndAi: true;
  /** 切换窗是否已过期;窗坏/无窗恒 true 不垫新鲜。 */
  cutoverExpired: boolean;
  problems: string[];
  /** 备齐只代表计划口径备齐,不代表已真迁移/已开通权益。 */
  migrationReady: boolean;
  /** 本片永不真迁移:已迁移恒 false。 */
  migrated: false;
  /** 迁移金额不计算、迁移期不重复收费:未定价 price=null。 */
  migrationAmount: null;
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
 * 迁移计划指纹:表头+逐用户按 userId 排序后全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一笔/表头字段指纹即变。
 */
export function computeMembershipMigrationFingerprint(
  plan: MembershipMigrationPlan,
): string {
  const head = [
    plan.migrationId,
    plan.sourceSystem ?? '',
    plan.targetSystem ?? '',
    plan.requestedBy ?? 'user',
    plan.operatorApprovalRef ?? '',
    plan.requestedAt,
    plan.dryRunEvidenceRef ?? '',
    plan.dryRunCompletedAt ?? '',
    plan.cutoverStart,
    plan.cutoverEnd,
    plan.rollbackPlanRef ?? '',
    plan.rollbackDeadline ?? '',
    plan.paidTierApprovalRef ?? '',
    plan.evidenceRef ?? '',
  ].join('|');
  const body = [...plan.entries]
    .sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0))
    .map((e) =>
      [
        e.userId,
        e.sourceTier,
        e.targetTier,
        e.consentEvidenceRef ?? '',
        e.downgradeConsentRef ?? '',
        e.switchesPreserved === true ? 'preserved' : 'not-preserved',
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
 * 迁移计划判定(只读):表头齐、源≠目标、发起方登记、运营批准、
 * 干跑先行、切换窗合法未过期、回滚计划与截止、逐用户同意/证据/
 * 档位映射/不悄悄降档/开关保留、付费档批准、声明数对版、指纹
 * 对版、单批上限逐项核;任一不过逐项点名、migrationReady 恒
 * false。空批恒不通过。now 未注入时以 requestedAt 判切换窗过期。
 */
export function evaluateMembershipMigration(
  plan: MembershipMigrationPlan,
  config: MembershipMigrationConfig = {},
  now?: string,
): MembershipMigrationEvaluation {
  const problems: string[] = [];
  const byTargetTier = emptyByTier();
  const noConsentUserIds: string[] = [];
  const unmappedTierUserIds: string[] = [];
  const silentDowngradeUserIds: string[] = [];
  const paidTierUserIds: string[] = [];
  const switchesNotPreservedUserIds: string[] = [];
  const duplicateUserIds: string[] = [];

  if (!plan.migrationId) problems.push('missing-migration-id');
  if (!plan.sourceSystem) problems.push('missing-source-system');
  if (!plan.targetSystem) problems.push('missing-target-system');
  if (plan.sourceSystem && plan.targetSystem && plan.sourceSystem === plan.targetSystem) {
    problems.push('source-equals-target');
  }
  if (!plan.evidenceRef) problems.push('missing-evidence');
  const requestedBy = plan.requestedBy ?? 'user';
  if (!(MEMBERSHIP_MIGRATION_REQUESTERS as readonly string[]).includes(requestedBy)) {
    problems.push(`unknown-requester:${String(requestedBy)}`);
  }
  if (requestedBy === 'operator' && !plan.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }

  const requestedAt = parseTime(plan.requestedAt);
  if (requestedAt === null) problems.push('bad-requested-at');

  const cutoverStart = parseTime(plan.cutoverStart);
  const cutoverEnd = parseTime(plan.cutoverEnd);
  if (cutoverStart === null) problems.push('bad-cutover-start');
  if (cutoverEnd === null) problems.push('bad-cutover-end');
  if (cutoverStart !== null && cutoverEnd !== null && cutoverEnd <= cutoverStart) {
    problems.push('cutover-not-positive');
  }
  if (requestedAt !== null && cutoverStart !== null && cutoverStart < requestedAt) {
    problems.push('cutover-before-request');
  }
  const nowMs = parseTime(now) ?? requestedAt;
  let cutoverExpired = true;
  if (cutoverEnd !== null && nowMs !== null) {
    if (nowMs >= cutoverEnd) {
      problems.push('cutover-expired');
    } else {
      cutoverExpired = false;
    }
  }

  // 先干跑后切换:干跑证据+时刻双齐,且干跑完成不晚于切换窗开始。
  const dryRunAt = parseTime(plan.dryRunCompletedAt);
  if (!plan.dryRunEvidenceRef) problems.push('missing-dry-run-evidence');
  if (!plan.dryRunCompletedAt) {
    problems.push('missing-dry-run-time');
  } else if (dryRunAt === null) {
    problems.push('bad-dry-run-time');
  } else if (cutoverStart !== null && dryRunAt > cutoverStart) {
    problems.push('dry-run-after-cutover-start');
  }

  // 回滚计划与截止必填:无回滚计划不开迁,截止不得早于切换窗结束。
  const rollbackDeadline = parseTime(plan.rollbackDeadline);
  if (!plan.rollbackPlanRef) problems.push('missing-rollback-plan');
  if (!plan.rollbackDeadline) {
    problems.push('missing-rollback-deadline');
  } else if (rollbackDeadline === null) {
    problems.push('bad-rollback-deadline');
  } else if (cutoverEnd !== null && rollbackDeadline < cutoverEnd) {
    problems.push('rollback-deadline-before-cutover-end');
  }

  const maxEntries = config.maxEntries ?? 500;
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    problems.push('bad-max-entries');
  } else if (plan.entries.length > maxEntries) {
    problems.push(`over-max-entries:${plan.entries.length}>${maxEntries}`);
  }
  if (plan.entries.length === 0) problems.push('empty-batch');

  const tierMapping = config.tierMapping ?? {};
  const seen = new Set<string>();
  for (const e of plan.entries) {
    if (!e.userId) {
      problems.push('missing-user-id');
      continue;
    }
    if (seen.has(e.userId)) duplicateUserIds.push(e.userId);
    seen.add(e.userId);
    if (!e.consentEvidenceRef) noConsentUserIds.push(e.userId);
    if (!e.evidenceRef) problems.push(`missing-entry-evidence:${e.userId}`);
    if (e.switchesPreserved !== true) switchesNotPreservedUserIds.push(e.userId);
    const targetOk = (MEMBERSHIP_TIERS as readonly string[]).includes(e.targetTier);
    if (!targetOk) {
      problems.push(`unknown-target-tier:${e.userId}:${String(e.targetTier)}`);
    } else {
      byTargetTier[e.targetTier] += 1;
      if (e.targetTier !== 'free') paidTierUserIds.push(e.userId);
    }
    // 源档位显式映射:未映射不猜;目标档低于映射档须降档同意。
    const mapped = tierMapping[e.sourceTier];
    if (!mapped) {
      unmappedTierUserIds.push(e.userId);
    } else if (
      targetOk &&
      MEMBERSHIP_MIGRATION_TIER_RANK[e.targetTier] <
        MEMBERSHIP_MIGRATION_TIER_RANK[mapped] &&
      !e.downgradeConsentRef
    ) {
      silentDowngradeUserIds.push(e.userId);
    }
  }
  if (duplicateUserIds.length > 0) {
    problems.push(`duplicate-users:${duplicateUserIds.join(',')}`);
  }
  if (noConsentUserIds.length > 0) {
    problems.push(`no-consent:${noConsentUserIds.join(',')}`);
  }
  if (unmappedTierUserIds.length > 0) {
    problems.push(`unmapped-tier:${unmappedTierUserIds.join(',')}`);
  }
  if (silentDowngradeUserIds.length > 0) {
    problems.push(`silent-downgrade:${silentDowngradeUserIds.join(',')}`);
  }
  if (switchesNotPreservedUserIds.length > 0) {
    problems.push(`switches-not-preserved:${switchesNotPreservedUserIds.join(',')}`);
  }
  if (paidTierUserIds.length > 0 && !plan.paidTierApprovalRef) {
    problems.push(`paid-tier-without-approval:${paidTierUserIds.join(',')}`);
  }

  if (plan.declaredTotal === null || plan.declaredTotal === undefined) {
    problems.push('missing-declared-total');
  } else if (plan.declaredTotal !== plan.entries.length) {
    problems.push(`declared-total-mismatch:${plan.declaredTotal}!=${plan.entries.length}`);
  }
  if (!plan.declaredByTargetTier) {
    problems.push('missing-declared-by-target-tier');
  } else {
    for (const tier of MEMBERSHIP_TIERS) {
      const declared = plan.declaredByTargetTier[tier];
      if (declared === undefined) {
        problems.push(`missing-declared-tier:${tier}`);
      } else if (declared !== byTargetTier[tier]) {
        problems.push(`declared-tier-mismatch:${tier}:${declared}!=${byTargetTier[tier]}`);
      }
    }
  }
  if (!plan.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (plan.declaredFingerprint !== computeMembershipMigrationFingerprint(plan)) {
    problems.push('fingerprint-mismatch');
  }

  const migrationReady = config.enabled === true && problems.length === 0;
  return {
    migrationId: plan.migrationId,
    sourceSystem: plan.sourceSystem ?? null,
    targetSystem: plan.targetSystem ?? null,
    total: plan.entries.length,
    byTargetTier,
    noConsentUserIds,
    unmappedTierUserIds,
    silentDowngradeUserIds,
    paidTierUserIds,
    switchesNotPreservedUserIds,
    duplicateUserIds,
    requestedByUserAi: requestedBy === 'user-ai',
    samePermissionForUserAndAi: true,
    cutoverExpired,
    problems,
    migrationReady,
    migrated: false,
    migrationAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言迁移计划备齐:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipMigrationReady(
  plan: MembershipMigrationPlan,
  config: MembershipMigrationConfig = {},
  now?: string,
): MembershipMigrationEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership migration disabled (fail-closed)');
  }
  const ev = evaluateMembershipMigration(plan, config, now);
  if (!ev.migrationReady) {
    throw new Error(`membership migration not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
