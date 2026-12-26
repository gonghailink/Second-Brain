// 意义引擎总线会员快照片 · 新功能(liudi-new-s6w94-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员时点快照口径模型(某时点逐用户档位/状态/开关定格),不真
//   收费、不碰 D1、不部署、不真抓取任何用户状态。快照备齐≠已
//   收费≠已开通售卖≠已回滚,金额不出现不计算,price=null。
// - 与账本/报告/回滚片分工:账本管逐笔流水,报告管周期汇总,
//   回滚管变更出事后退回;本片管回滚/迁移/审计要用的留底本身——
//   时点纯净、完整性对账、独立核验、指纹防篡改、留存硬门。
//   用户权限=用户 AI 权限,同一会员记录同一开关,快照一户一行,
//   不另开 AI 行双计;运营代拍须批准证据,不悄悄批量定格用户。
// - 时点纯净:快照时点 asOf 不得晚于拍摄时刻,逐行观测时刻不得
//   晚于 asOf——拿之后的状态冒充当时恒挡;拍摄不得在未来。
// - 完整性不垫数:应拍人数由调用方注入,未注入/为零覆盖率恒
//   null;要求全覆盖时人数不满恒不通过,空快照恒不通过,不拿
//   局部快照冒充全量留底。声明总数/逐档/逐状态须与明细重算
//   全等,指纹改行不改声明即对不上(FNV-1a 轻哈希,明标不
//   冒充密码学签名)。
// - 逐行对版:付费档须权益证据,过期还开着开关逐行点名,试用
//   须试用到期,敏感字段(凭证/支付工具等)出现逐行点名恒挡,
//   不脱敏后放行、不静默剔除。
// - 核验独立:核验人不得是拍摄人,核验须证据且不早于拍摄;
//   留存期必填且晚于拍摄,过期快照恒不通过,法律保留须证据。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 快照用途登记:用途外不自创。 */
export const MEMBERSHIP_SNAPSHOT_PURPOSES = [
  'pre-change',
  'pre-migration',
  'pre-rollback',
  'audit',
  'periodic',
] as const;
export type MembershipSnapshotPurpose =
  (typeof MEMBERSHIP_SNAPSHOT_PURPOSES)[number];

/** 会员状态登记:状态外不自创。 */
export const MEMBERSHIP_SNAPSHOT_STATUSES = [
  'active',
  'trial',
  'grace',
  'expired',
  'suspended',
] as const;
export type MembershipSnapshotStatus =
  (typeof MEMBERSHIP_SNAPSHOT_STATUSES)[number];

/** 拍摄方登记:本人/用户 AI 同一权限;运营代拍须批准证据。 */
export const MEMBERSHIP_SNAPSHOT_TAKERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipSnapshotTaker =
  (typeof MEMBERSHIP_SNAPSHOT_TAKERS)[number];

/** 恒禁字段:快照只记档位/状态/开关/证据引用,不带凭证与支付工具。 */
export const MEMBERSHIP_SNAPSHOT_FORBIDDEN_FIELDS = [
  'credential',
  'password',
  'apiKey',
  'accessToken',
  'paymentMethod',
  'cardNumber',
  'bankAccount',
  'amount',
  'price',
] as const;

/** 快照逐行:一户一行,用户与用户 AI 同一记录不另开行。 */
export interface MembershipSnapshotEntry {
  userId: string;
  tier: MembershipTier;
  status: MembershipSnapshotStatus;
  /** 会员开关在 asOf 时点的状态:用户与用户 AI 同一开关。 */
  switchEnabled: boolean;
  /** 该行状态的观测时刻:不得晚于 asOf,时点纯净。 */
  observedAt: string;
  /** 付费档权益到期;付费档必填,过期还开开关恒挡。 */
  expiresAt?: string | null;
  /** 试用到期;status=trial 时必填。 */
  trialEndsAt?: string | null;
  /** 付费档权益证据:无证据的付费行不采信。 */
  entitlementRef?: string | null;
  /** 账本序号:快照行须能对回账本,不凭空定格。 */
  ledgerSeq?: number | null;
  evidenceRef?: string | null;
  [key: string]: unknown;
}

/** 快照表头:用途/时点/拍摄/核验/留存/声明数/指纹。 */
export interface MembershipSnapshot {
  snapshotId: string;
  purpose?: MembershipSnapshotPurpose;
  /** 快照时点:逐行状态以此时点为准。 */
  asOf: string;
  takenAt: string;
  takenBy?: MembershipSnapshotTaker;
  /** 运营代拍批准证据;takenBy=operator 时必填。 */
  operatorApprovalRef?: string | null;
  /** 来源账本引用:快照须有源,不凭空定格。 */
  sourceLedgerRef?: string | null;
  evidenceRef?: string | null;
  /** 独立核验:核验人不得是拍摄人,须证据且不早于拍摄。 */
  verifierId?: string | null;
  takerId?: string | null;
  verifiedAt?: string | null;
  verifiedRef?: string | null;
  /** 留存截止:必填且晚于拍摄,过期快照恒不通过。 */
  retentionUntil?: string | null;
  legalHold?: boolean;
  legalHoldRef?: string | null;
  declaredTotal?: number | null;
  declaredByTier?: Partial<Record<MembershipTier, number>> | null;
  declaredByStatus?: Partial<Record<MembershipSnapshotStatus, number>> | null;
  declaredFingerprint?: string | null;
  entries: readonly MembershipSnapshotEntry[];
}

export interface MembershipSnapshotConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,断言直接抛。 */
  enabled?: boolean;
  /** 单快照行数上限(可配,数值不写死;默认只是口径起点)。 */
  maxEntries?: number;
  /** 应拍人数(调用方注入):未注入覆盖率恒 null 不垫数。 */
  expectedUsers?: number | null;
  /** 要求全覆盖:人数不满或分母缺失恒不通过。 */
  requireFullCoverage?: boolean;
}

export interface MembershipSnapshotEvaluation {
  snapshotId: string;
  total: number;
  byTier: Record<MembershipTier, number>;
  byStatus: Record<MembershipSnapshotStatus, number>;
  /** 覆盖率:分母未注入/为零恒 null,不垫 100%。 */
  coverage: number | null;
  /** 观测时刻晚于 asOf 的行逐行点名:时点不纯净。 */
  afterAsOfUserIds: string[];
  /** 付费档无权益证据的行逐行点名。 */
  paidWithoutEntitlementUserIds: string[];
  /** 已过期还开着开关的行逐行点名。 */
  expiredSwitchOnUserIds: string[];
  /** 带恒禁字段的行逐行点名。 */
  forbiddenFieldUserIds: string[];
  duplicateUserIds: string[];
  takenByUserAi: boolean;
  sameRecordForUserAndAi: true;
  /** 快照是否已过留存期;留存坏/无留存恒 true 不垫新鲜。 */
  retentionExpired: boolean;
  problems: string[];
  /** 备齐只代表口径备齐,不代表已真拍摄/已收费/已回滚。 */
  snapshotReady: boolean;
  snapshotAmount: null;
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

function emptyByStatus(): Record<MembershipSnapshotStatus, number> {
  return { active: 0, trial: 0, grace: 0, expired: 0, suspended: 0 };
}

/**
 * 快照指纹:表头+逐行按 userId 排序后全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一行/表头字段指纹即变。
 */
export function computeMembershipSnapshotFingerprint(
  snapshot: MembershipSnapshot,
): string {
  const head = [
    snapshot.snapshotId,
    snapshot.purpose ?? '',
    snapshot.asOf,
    snapshot.takenAt,
    snapshot.takenBy ?? 'user',
    snapshot.operatorApprovalRef ?? '',
    snapshot.sourceLedgerRef ?? '',
    snapshot.evidenceRef ?? '',
    snapshot.takerId ?? '',
    snapshot.verifierId ?? '',
    snapshot.verifiedAt ?? '',
    snapshot.verifiedRef ?? '',
    snapshot.retentionUntil ?? '',
    snapshot.legalHold === true ? 'legal-hold' : 'no-legal-hold',
    snapshot.legalHoldRef ?? '',
  ].join('|');
  const body = [...snapshot.entries]
    .sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0))
    .map((e) =>
      [
        e.userId,
        e.tier,
        e.status,
        e.switchEnabled === true ? 'on' : 'off',
        e.observedAt,
        e.expiresAt ?? '',
        e.trialEndsAt ?? '',
        e.entitlementRef ?? '',
        e.ledgerSeq === null || e.ledgerSeq === undefined ? '' : String(e.ledgerSeq),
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
 * 快照判定(只读):用途/拍摄方登记、时点纯净、来源账本、运营
 * 批准、独立核验、留存硬门、逐行档位状态/付费权益/过期开关/
 * 试用到期/账本序号/恒禁字段、覆盖对账、声明数对版、指纹对版、
 * 单快照上限逐项核;任一不过逐项点名、snapshotReady 恒 false。
 * 空快照恒不通过。now 未注入时以 takenAt 判留存/未来。
 */
export function evaluateMembershipSnapshot(
  snapshot: MembershipSnapshot,
  config: MembershipSnapshotConfig = {},
  now?: string,
): MembershipSnapshotEvaluation {
  const problems: string[] = [];
  const byTier = emptyByTier();
  const byStatus = emptyByStatus();
  const afterAsOfUserIds: string[] = [];
  const paidWithoutEntitlementUserIds: string[] = [];
  const expiredSwitchOnUserIds: string[] = [];
  const forbiddenFieldUserIds: string[] = [];
  const duplicateUserIds: string[] = [];

  if (!snapshot.snapshotId) problems.push('missing-snapshot-id');
  if (!snapshot.purpose) {
    problems.push('missing-purpose');
  } else if (!(MEMBERSHIP_SNAPSHOT_PURPOSES as readonly string[]).includes(snapshot.purpose)) {
    problems.push(`unknown-purpose:${String(snapshot.purpose)}`);
  }
  if (!snapshot.sourceLedgerRef) problems.push('missing-source-ledger');
  if (!snapshot.evidenceRef) problems.push('missing-evidence');
  const takenBy = snapshot.takenBy ?? 'user';
  if (!(MEMBERSHIP_SNAPSHOT_TAKERS as readonly string[]).includes(takenBy)) {
    problems.push(`unknown-taker:${String(takenBy)}`);
  }
  if (takenBy === 'operator' && !snapshot.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }

  const asOf = parseTime(snapshot.asOf);
  const takenAt = parseTime(snapshot.takenAt);
  if (asOf === null) problems.push('bad-as-of');
  if (takenAt === null) problems.push('bad-taken-at');
  if (asOf !== null && takenAt !== null && asOf > takenAt) {
    problems.push('as-of-after-taken-at');
  }
  const nowMs = parseTime(now) ?? takenAt;
  if (now !== undefined && parseTime(now) === null) problems.push('bad-now');
  if (takenAt !== null && nowMs !== null && takenAt > nowMs) {
    problems.push('taken-in-future');
  }

  // 独立核验:核验人/时刻/证据三齐,不得自拍自验,不得早于拍摄。
  if (!snapshot.verifierId) problems.push('missing-verifier');
  if (!snapshot.verifiedRef) problems.push('missing-verified-evidence');
  const verifiedAt = parseTime(snapshot.verifiedAt);
  if (!snapshot.verifiedAt) {
    problems.push('missing-verified-at');
  } else if (verifiedAt === null) {
    problems.push('bad-verified-at');
  } else if (takenAt !== null && verifiedAt < takenAt) {
    problems.push('verified-before-taken');
  }
  if (
    snapshot.verifierId &&
    snapshot.takerId &&
    snapshot.verifierId === snapshot.takerId
  ) {
    problems.push('self-verification');
  }
  if (!snapshot.takerId) problems.push('missing-taker-id');

  // 留存硬门:无留存/坏留存恒判过期;法律保留须证据。
  const retentionUntil = parseTime(snapshot.retentionUntil);
  let retentionExpired = true;
  if (!snapshot.retentionUntil) {
    problems.push('missing-retention-until');
  } else if (retentionUntil === null) {
    problems.push('bad-retention-until');
  } else if (takenAt !== null && retentionUntil <= takenAt) {
    problems.push('retention-not-after-taken');
  } else if (nowMs !== null && nowMs >= retentionUntil) {
    problems.push('retention-expired');
  } else {
    retentionExpired = false;
  }
  if (snapshot.legalHold === true && !snapshot.legalHoldRef) {
    problems.push('legal-hold-without-evidence');
  }

  const maxEntries = config.maxEntries ?? 5000;
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    problems.push('bad-max-entries');
  } else if (snapshot.entries.length > maxEntries) {
    problems.push(`over-max-entries:${snapshot.entries.length}>${maxEntries}`);
  }
  if (snapshot.entries.length === 0) problems.push('empty-snapshot');

  const seen = new Set<string>();
  for (const e of snapshot.entries) {
    if (!e.userId) {
      problems.push('missing-user-id');
      continue;
    }
    if (seen.has(e.userId)) duplicateUserIds.push(e.userId);
    seen.add(e.userId);
    if (!e.evidenceRef) problems.push(`missing-entry-evidence:${e.userId}`);
    if (typeof e.switchEnabled !== 'boolean') {
      problems.push(`switch-state-unknown:${e.userId}`);
    }
    const forbidden = MEMBERSHIP_SNAPSHOT_FORBIDDEN_FIELDS.filter(
      (f) => e[f] !== undefined && e[f] !== null,
    );
    if (forbidden.length > 0) {
      forbiddenFieldUserIds.push(e.userId);
      problems.push(`forbidden-fields:${e.userId}:${forbidden.join(',')}`);
    }
    const tierOk = (MEMBERSHIP_TIERS as readonly string[]).includes(e.tier);
    const statusOk = (MEMBERSHIP_SNAPSHOT_STATUSES as readonly string[]).includes(e.status);
    if (!tierOk) problems.push(`unknown-tier:${e.userId}`);
    if (!statusOk) problems.push(`unknown-status:${e.userId}`);
    if (tierOk) byTier[e.tier] += 1;
    if (statusOk) byStatus[e.status] += 1;

    const observedAt = parseTime(e.observedAt);
    if (observedAt === null) {
      problems.push(`bad-observed-at:${e.userId}`);
    } else if (asOf !== null && observedAt > asOf) {
      afterAsOfUserIds.push(e.userId);
    }
    if (
      e.ledgerSeq === null ||
      e.ledgerSeq === undefined ||
      !Number.isInteger(e.ledgerSeq) ||
      e.ledgerSeq < 0
    ) {
      problems.push(`bad-ledger-seq:${e.userId}`);
    }
    if (tierOk && e.tier !== 'free') {
      if (!e.entitlementRef) paidWithoutEntitlementUserIds.push(e.userId);
      const expiresAt = parseTime(e.expiresAt);
      if (!e.expiresAt) {
        problems.push(`paid-missing-expires-at:${e.userId}`);
      } else if (expiresAt === null) {
        problems.push(`bad-expires-at:${e.userId}`);
      } else if (asOf !== null && expiresAt <= asOf && e.switchEnabled === true) {
        expiredSwitchOnUserIds.push(e.userId);
      }
    }
    if (e.status === 'expired' && e.switchEnabled === true) {
      if (!expiredSwitchOnUserIds.includes(e.userId)) {
        expiredSwitchOnUserIds.push(e.userId);
      }
    }
    if (e.status === 'trial') {
      const trialEndsAt = parseTime(e.trialEndsAt);
      if (!e.trialEndsAt) {
        problems.push(`trial-missing-ends-at:${e.userId}`);
      } else if (trialEndsAt === null) {
        problems.push(`bad-trial-ends-at:${e.userId}`);
      } else if (asOf !== null && trialEndsAt <= asOf) {
        problems.push(`trial-already-ended:${e.userId}`);
      }
    }
    if (e.status === 'suspended' && e.switchEnabled === true) {
      problems.push(`suspended-switch-on:${e.userId}`);
    }
  }
  if (duplicateUserIds.length > 0) {
    problems.push(`duplicate-users:${duplicateUserIds.join(',')}`);
  }
  if (afterAsOfUserIds.length > 0) {
    problems.push(`observed-after-as-of:${afterAsOfUserIds.join(',')}`);
  }
  if (paidWithoutEntitlementUserIds.length > 0) {
    problems.push(
      `paid-without-entitlement:${paidWithoutEntitlementUserIds.join(',')}`,
    );
  }
  if (expiredSwitchOnUserIds.length > 0) {
    problems.push(`expired-switch-on:${expiredSwitchOnUserIds.join(',')}`);
  }

  // 覆盖对账:分母未注入/为零覆盖率恒 null;要求全覆盖不满恒挡。
  const expected = config.expectedUsers;
  let coverage: number | null = null;
  if (expected !== null && expected !== undefined) {
    if (!Number.isInteger(expected) || expected <= 0) {
      problems.push('bad-expected-users');
    } else {
      coverage = seen.size / expected;
      if (seen.size > expected) {
        problems.push(`entries-over-expected:${seen.size}>${expected}`);
      }
    }
  }
  if (config.requireFullCoverage === true) {
    if (coverage === null) {
      problems.push('full-coverage-denominator-missing');
    } else if (coverage < 1) {
      problems.push(`coverage-incomplete:${seen.size}/${String(expected)}`);
    }
  }

  if (snapshot.declaredTotal === null || snapshot.declaredTotal === undefined) {
    problems.push('missing-declared-total');
  } else if (snapshot.declaredTotal !== snapshot.entries.length) {
    problems.push(
      `declared-total-mismatch:${snapshot.declaredTotal}!=${snapshot.entries.length}`,
    );
  }
  if (!snapshot.declaredByTier) {
    problems.push('missing-declared-by-tier');
  } else {
    for (const tier of MEMBERSHIP_TIERS) {
      const declared = snapshot.declaredByTier[tier];
      if (declared === undefined) {
        problems.push(`missing-declared-tier:${tier}`);
      } else if (declared !== byTier[tier]) {
        problems.push(`declared-tier-mismatch:${tier}:${declared}!=${byTier[tier]}`);
      }
    }
  }
  if (!snapshot.declaredByStatus) {
    problems.push('missing-declared-by-status');
  } else {
    for (const status of MEMBERSHIP_SNAPSHOT_STATUSES) {
      const declared = snapshot.declaredByStatus[status];
      if (declared === undefined) {
        problems.push(`missing-declared-status:${status}`);
      } else if (declared !== byStatus[status]) {
        problems.push(
          `declared-status-mismatch:${status}:${declared}!=${byStatus[status]}`,
        );
      }
    }
  }
  if (!snapshot.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (
    snapshot.declaredFingerprint !== computeMembershipSnapshotFingerprint(snapshot)
  ) {
    problems.push('fingerprint-mismatch');
  }

  const snapshotReady = config.enabled === true && problems.length === 0;
  return {
    snapshotId: snapshot.snapshotId,
    total: snapshot.entries.length,
    byTier,
    byStatus,
    coverage,
    afterAsOfUserIds,
    paidWithoutEntitlementUserIds,
    expiredSwitchOnUserIds,
    forbiddenFieldUserIds,
    duplicateUserIds,
    takenByUserAi: takenBy === 'user-ai',
    sameRecordForUserAndAi: true,
    retentionExpired,
    problems,
    snapshotReady,
    snapshotAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言快照备齐:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipSnapshotReady(
  snapshot: MembershipSnapshot,
  config: MembershipSnapshotConfig = {},
  now?: string,
): MembershipSnapshotEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership snapshot disabled (fail-closed)');
  }
  const ev = evaluateMembershipSnapshot(snapshot, config, now);
  if (!ev.snapshotReady) {
    throw new Error(`membership snapshot not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
