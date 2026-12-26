// 意义引擎总线会员审计片 · 新功能(liudi-new-s6w88-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员周期审计口径模型,不真收费、不碰 D1、不部署。审计通过≠
//   已收费≠已开通售卖,金额不出现、审计金额不计算,price=null。
// - 与账本片/开关审计片分工:账本管逐笔入账与哈希链,开关审计管
//   每次开关变更留痕,本片管一个审计周期内跨用户抽样对账——
//   声明档对账本档、账本清不清、证据齐不齐、用户与用户 AI
//   同一开关对不对版、过期还开着没有,逐用户出发现逐项点名。
// - 审计独立:审计人不得是运营操作人,自审自过不采信;审计须
//   证据引用、审计时刻不得早于周期结束、过旧审计不垫当期。
// - 抽样覆盖如实报:应审人数由调用方注入,未注入/为零覆盖率
//   恒 null 不垫 100%;要求全覆盖时抽样不满恒不通过,空抽样
//   恒不通过,不拿零发现冒充审过。
// - 用户权限=用户 AI 权限:同一会员同一开关,两面状态不一致
//   即发现;审计只出发现不改档、不开关、不收费。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

export const MEMBERSHIP_AUDIT_FINDING_KINDS = [
  'tier-mismatch',
  'ledger-not-clean',
  'evidence-missing',
  'switch-parity-break',
  'expired-but-enabled',
  'tier-unknown',
] as const;
export type MembershipAuditFindingKind =
  (typeof MEMBERSHIP_AUDIT_FINDING_KINDS)[number];

export type MembershipAuditSeverity = 'critical' | 'major' | 'minor';

const SEVERITY: Record<MembershipAuditFindingKind, MembershipAuditSeverity> = {
  'tier-mismatch': 'critical',
  'ledger-not-clean': 'critical',
  'evidence-missing': 'major',
  'switch-parity-break': 'critical',
  'expired-but-enabled': 'major',
  'tier-unknown': 'major',
};

/** 一名被抽用户在审计时点的快照(只记引用,不记金额/凭证)。 */
export interface MembershipAuditSample {
  userId: string;
  /** 会员系统声明档。 */
  declaredTier: MembershipTier;
  /** 账本末笔档;空账/坏账为 null,不垫档。 */
  ledgerTier: MembershipTier | null;
  /** 账本片判定是否账清。 */
  ledgerClean: boolean;
  /** 证据引用清单(支付/退费/试用等);付费档无证据即发现。 */
  evidenceRefs: readonly string[];
  /** 用户面开关状态。 */
  switchEnabled: boolean;
  /** 用户 AI 面开关状态;须与用户面全等。 */
  userAiSwitchEnabled: boolean;
  /** 会员到期时刻;free 档可 null。 */
  expiresAt?: string | null;
}

export interface MembershipAuditRun {
  auditId: string;
  /** 审计人;不得与运营操作人同一人。 */
  auditorId: string;
  /** 被审周期运营操作人。 */
  operatorId: string;
  periodStart: string;
  periodEnd: string;
  /** 审计时刻,不得早于周期结束、不得未来。 */
  at: string;
  /** 审计工作底稿证据引用;无证据审计不采信。 */
  evidenceRef?: string | null;
  samples: readonly MembershipAuditSample[];
}

export interface MembershipAuditConfig {
  /** 开关默认关 fail-closed:关着只读出发现照常,auditPassed 恒 false。 */
  enabled?: boolean;
  /** 应审总人数(调用方注入);未注入/为零覆盖率 null 不垫。 */
  expectedUserCount?: number | null;
  /** true 时抽样须覆盖全部应审人数才谈通过。 */
  requireFullCoverage?: boolean;
  /** 审计过旧阈值天数(可配口径起点,非定版);默认 30。 */
  maxAuditAgeDays?: number;
}

export interface MembershipAuditFinding {
  userId: string;
  kind: MembershipAuditFindingKind;
  severity: MembershipAuditSeverity;
  detail: string;
}

export interface MembershipAuditEvaluation {
  auditId: string;
  sampledUsers: number;
  expectedUserCount: number | null;
  /** 覆盖率;分母未注入/为零恒 null 不垫 100%。 */
  coverageRatio: number | null;
  findings: MembershipAuditFinding[];
  byKind: Record<MembershipAuditFindingKind, number>;
  bySeverity: Record<MembershipAuditSeverity, number>;
  /** 有发现的用户逐个点名,不拿总数掩盖。 */
  usersWithFindings: string[];
  problems: string[];
  /** 审计通过只代表本周期抽样对账清,不代表已收费/已开通。 */
  auditPassed: boolean;
  sameSwitchForUserAndAi: true;
  /** 审计金额不计算:未定价 price=null。 */
  auditAmount: null;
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

/**
 * 会员审计判定(只读出发现):独立性/证据/周期/时刻/覆盖逐项核,
 * 逐用户档位对账、账清、证据、开关对版、过期开着逐项出发现;
 * 任一问题或发现 auditPassed 恒 false。空抽样恒不通过。
 * now 由调用方注入,不取系统钟冒充。
 */
export function evaluateMembershipAudit(
  run: MembershipAuditRun,
  now: string,
  config: MembershipAuditConfig = {},
): MembershipAuditEvaluation {
  const problems: string[] = [];
  const findings: MembershipAuditFinding[] = [];
  const byKind = Object.fromEntries(
    MEMBERSHIP_AUDIT_FINDING_KINDS.map((k) => [k, 0]),
  ) as Record<MembershipAuditFindingKind, number>;
  const bySeverity: Record<MembershipAuditSeverity, number> = {
    critical: 0,
    major: 0,
    minor: 0,
  };
  const addFinding = (
    userId: string,
    kind: MembershipAuditFindingKind,
    detail: string,
  ) => {
    findings.push({ userId, kind, severity: SEVERITY[kind], detail });
    byKind[kind] += 1;
    bySeverity[SEVERITY[kind]] += 1;
  };

  if (!run.auditId) problems.push('audit-id-empty');
  if (!run.auditorId) problems.push('auditor-empty');
  if (!run.operatorId) problems.push('operator-empty');
  if (run.auditorId && run.auditorId === run.operatorId) {
    problems.push('auditor-not-independent');
  }
  if (!run.evidenceRef) problems.push('audit-evidence-missing');

  const start = parseTime(run.periodStart);
  const end = parseTime(run.periodEnd);
  const at = parseTime(run.at);
  const nowMs = parseTime(now);
  if (start === null) problems.push('period-start-bad');
  if (end === null) problems.push('period-end-bad');
  if (start !== null && end !== null && end <= start) {
    problems.push('period-inverted');
  }
  if (at === null) problems.push('audit-at-bad');
  if (nowMs === null) problems.push('now-bad');
  if (at !== null && end !== null && at < end) {
    problems.push('audit-before-period-end');
  }
  if (at !== null && nowMs !== null && at > nowMs) {
    problems.push('audit-in-future');
  }
  const maxAgeDays = config.maxAuditAgeDays ?? 30;
  if (!Number.isFinite(maxAgeDays) || maxAgeDays <= 0) {
    problems.push('max-audit-age-bad');
  } else if (
    at !== null &&
    nowMs !== null &&
    nowMs - at > maxAgeDays * 24 * 60 * 60 * 1000
  ) {
    problems.push('audit-stale');
  }

  if (run.samples.length === 0) problems.push('sample-empty');
  const seen = new Set<string>();
  for (const s of run.samples) {
    if (!s.userId) {
      problems.push('sample-user-empty');
      continue;
    }
    if (seen.has(s.userId)) problems.push(`sample-duplicate:${s.userId}`);
    seen.add(s.userId);
    if (!MEMBERSHIP_TIERS.includes(s.declaredTier)) {
      addFinding(s.userId, 'tier-unknown', `declared:${s.declaredTier}`);
    }
    if (s.ledgerTier !== null && !MEMBERSHIP_TIERS.includes(s.ledgerTier)) {
      addFinding(s.userId, 'tier-unknown', `ledger:${s.ledgerTier}`);
    }
    if (s.declaredTier !== s.ledgerTier) {
      addFinding(
        s.userId,
        'tier-mismatch',
        `declared-${s.declaredTier}-ledger-${s.ledgerTier ?? 'null'}`,
      );
    }
    if (!s.ledgerClean) {
      addFinding(s.userId, 'ledger-not-clean', 'ledger evaluation not clean');
    }
    const refs = (s.evidenceRefs ?? []).filter((r) => !!r);
    if (s.declaredTier !== 'free' && refs.length === 0) {
      addFinding(s.userId, 'evidence-missing', `tier-${s.declaredTier}`);
    }
    if (s.switchEnabled !== s.userAiSwitchEnabled) {
      addFinding(
        s.userId,
        'switch-parity-break',
        `user-${s.switchEnabled}-ai-${s.userAiSwitchEnabled}`,
      );
    }
    const expires = parseTime(s.expiresAt);
    if (s.expiresAt && expires === null) {
      problems.push(`expires-at-bad:${s.userId}`);
    } else if (
      expires !== null &&
      at !== null &&
      expires < at &&
      s.switchEnabled
    ) {
      addFinding(s.userId, 'expired-but-enabled', `expired-${s.expiresAt}`);
    }
  }

  const expected = config.expectedUserCount ?? null;
  if (expected !== null && (!Number.isInteger(expected) || expected < 0)) {
    problems.push('expected-user-count-bad');
  }
  const coverageRatio =
    expected !== null && expected > 0
      ? Math.min(run.samples.length, expected) / expected
      : null;
  if (config.requireFullCoverage === true) {
    if (expected === null || expected === 0) {
      problems.push('full-coverage-denominator-missing');
    } else if (run.samples.length < expected) {
      problems.push(
        `coverage-incomplete:${run.samples.length}/${expected}`,
      );
    }
  }

  const usersWithFindings = [...new Set(findings.map((f) => f.userId))];
  const passed =
    config.enabled === true && problems.length === 0 && findings.length === 0;
  return {
    auditId: run.auditId,
    sampledUsers: run.samples.length,
    expectedUserCount: expected,
    coverageRatio,
    findings,
    byKind,
    bySeverity,
    usersWithFindings,
    problems,
    auditPassed: passed,
    sameSwitchForUserAndAi: true,
    auditAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 审计通过断言:开关关/任一问题/任一发现一律抛并逐项点名。 */
export function assertMembershipAuditPassed(
  run: MembershipAuditRun,
  now: string,
  config: MembershipAuditConfig = {},
): MembershipAuditEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership audit disabled (fail-closed)');
  }
  const ev = evaluateMembershipAudit(run, now, config);
  if (!ev.auditPassed) {
    const named = [
      ...ev.problems,
      ...ev.findings.map((f) => `${f.kind}:${f.userId}`),
    ];
    throw new Error(`membership audit not passed: ${named.join(',')}`);
  }
  return ev;
}
