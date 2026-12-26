// 意义引擎总线会员报告片 · 新功能(liudi-new-s6w89-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员周期报告口径模型,不真收费、不碰 D1、不部署。报告生成≠
//   已收费≠已开通售卖,金额/营收不出现不计算,price=null 未定价。
// - 报告须周期[periodStart,periodEnd)+生成时刻+证据引用三齐;周期
//   未走完(生成时刻早于周期结束)恒标未完,不拿半截周期冒充整期。
// - 汇总数逐项重算对版:总笔数/独立用户/逐档/逐类声明数须与
//   明细重算全等,不等逐项点名,不垫数凑平;空报告恒不通过。
// - 明细逐笔须证据引用,周期外/未来(晚于生成时刻)/重复 id/
//   未知档位种类逐笔点名;报告指纹含表头+逐笔排序后全字段
//   (FNV-1a 轻哈希,明标不冒充密码学签名),改明细不改声明
//   指纹即对不上。
// - 用户权限=用户 AI 权限:用户 AI 的记录归同一 userId 汇总,
//   不另开 AI 账、不双计独立用户;AI 记录逐笔点名如实报。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

export const MEMBERSHIP_REPORT_KINDS = [
  'subscribe',
  'renew',
  'upgrade',
  'downgrade',
  'refund',
  'trial-start',
  'trial-convert',
  'correction',
] as const;
export type MembershipReportKind = (typeof MEMBERSHIP_REPORT_KINDS)[number];

/** 报告明细一笔(只记证据引用,不记金额)。 */
export interface MembershipReportRecord {
  recordId: string;
  userId: string;
  /** user=用户本人;user-ai=用户 AI,归同一 userId 不双计。 */
  actor?: 'user' | 'user-ai';
  kind: MembershipReportKind;
  /** 该笔落定档位。 */
  tier: MembershipTier;
  at: string;
  evidenceRef?: string | null;
}

/** 报告表头与声明汇总数(声明数须与明细重算全等)。 */
export interface MembershipReportHeader {
  reportId: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  evidenceRef?: string | null;
  declaredTotal?: number | null;
  declaredUsers?: number | null;
  declaredByTier?: Partial<Record<MembershipTier, number>> | null;
  declaredByKind?: Partial<Record<MembershipReportKind, number>> | null;
  declaredFingerprint?: string | null;
}

export interface MembershipReportConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,生成/断言直接抛。 */
  enabled?: boolean;
  /** 报告新鲜窗(分钟,可配);生成后超过即标过期,不垫新鲜。 */
  maxAgeMinutes?: number;
}

export interface MembershipReportEvaluation {
  reportId: string;
  total: number;
  /** 独立用户数:用户 AI 归同一 userId,不双计。 */
  users: number;
  byTier: Record<MembershipTier, number>;
  byKind: Record<MembershipReportKind, number>;
  /** 用户 AI 记录逐笔点名,如实报不藏。 */
  userAiRecordIds: string[];
  /** 周期是否已走完(生成时刻>=周期结束)。 */
  periodComplete: boolean;
  /** 报告是否过期(相对 now 超新鲜窗);未注入 now 为 null 不垫判定。 */
  stale: boolean | null;
  fingerprint: string;
  problems: string[];
  /** 报告就绪只代表口径对版,不代表已收费/已开通。 */
  reportReady: boolean;
  sameReportForUserAndAi: true;
  /** 营收不计算:未定价 price=null。 */
  revenue: null;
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

/** FNV-1a 轻哈希(明标不冒充密码学签名),覆盖表头+逐笔排序全字段。 */
export function computeMembershipReportFingerprint(
  header: Pick<MembershipReportHeader, 'reportId' | 'periodStart' | 'periodEnd' | 'generatedAt'>,
  records: readonly MembershipReportRecord[],
): string {
  const rows = [...records]
    .sort((a, b) => a.recordId.localeCompare(b.recordId))
    .map((r) =>
      [r.recordId, r.userId, r.actor ?? 'user', r.kind, r.tier, r.at, r.evidenceRef ?? ''].join('|'),
    );
  const payload = [
    header.reportId,
    header.periodStart,
    header.periodEnd,
    header.generatedAt,
    ...rows,
  ].join('\n');
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 报告判定(只读):表头三齐、周期走完、明细逐笔在周期内有证据
 * 不重复、声明汇总与重算全等、声明指纹对版逐项核;任一不过逐项
 * 点名、reportReady 恒 false。空报告恒不通过,不垫数。
 */
export function evaluateMembershipReport(
  header: MembershipReportHeader,
  records: readonly MembershipReportRecord[],
  options: { now?: string; maxAgeMinutes?: number } = {},
): MembershipReportEvaluation {
  const byTier = Object.fromEntries(
    MEMBERSHIP_TIERS.map((t) => [t, 0]),
  ) as Record<MembershipTier, number>;
  const byKind = Object.fromEntries(
    MEMBERSHIP_REPORT_KINDS.map((k) => [k, 0]),
  ) as Record<MembershipReportKind, number>;
  const problems: string[] = [];
  const userAiRecordIds: string[] = [];

  if (!header?.reportId) problems.push('report-id-empty');
  if (!header?.evidenceRef) problems.push('report-evidence-missing');
  const start = parseTime(header?.periodStart);
  const end = parseTime(header?.periodEnd);
  const generated = parseTime(header?.generatedAt);
  if (start === null) problems.push('period-start-bad');
  if (end === null) problems.push('period-end-bad');
  if (generated === null) problems.push('generated-at-bad');
  if (start !== null && end !== null && end <= start) {
    problems.push('period-invalid:end-not-after-start');
  }
  const periodComplete =
    end !== null && generated !== null && generated >= end;
  if (end !== null && generated !== null && !periodComplete) {
    problems.push('period-incomplete:generated-before-period-end');
  }
  if (records.length === 0) problems.push('report-empty');

  const seen = new Set<string>();
  const userIds = new Set<string>();
  for (const [i, r] of records.entries()) {
    const tag = r?.recordId || `#${i}`;
    if (!r || !r.recordId) {
      problems.push(`record-id-empty:${tag}`);
      continue;
    }
    if (seen.has(r.recordId)) problems.push(`record-duplicate:${r.recordId}`);
    seen.add(r.recordId);
    if (!r.userId) problems.push(`user-id-empty:${r.recordId}`);
    else userIds.add(r.userId);
    if (r.actor !== undefined && r.actor !== 'user' && r.actor !== 'user-ai') {
      problems.push(`actor-unknown:${r.recordId}:${r.actor}`);
    }
    if (r.actor === 'user-ai') userAiRecordIds.push(r.recordId);
    if (!MEMBERSHIP_REPORT_KINDS.includes(r.kind)) {
      problems.push(`kind-unknown:${r.recordId}:${r.kind}`);
    } else {
      byKind[r.kind] += 1;
    }
    if (!MEMBERSHIP_TIERS.includes(r.tier)) {
      problems.push(`tier-unknown:${r.recordId}:${r.tier}`);
    } else {
      byTier[r.tier] += 1;
    }
    if (!r.evidenceRef) problems.push(`evidence-missing:${r.recordId}`);
    const at = parseTime(r.at);
    if (at === null) {
      problems.push(`at-bad:${r.recordId}`);
    } else {
      if (start !== null && at < start) problems.push(`record-before-period:${r.recordId}`);
      if (end !== null && at >= end) problems.push(`record-after-period:${r.recordId}`);
      if (generated !== null && at > generated) {
        problems.push(`record-after-generated:${r.recordId}`);
      }
    }
  }

  // 声明汇总逐项对版:未声明恒挡,不垫默认数。
  const checkDeclared = (label: string, declared: number | null | undefined, actual: number) => {
    if (declared === null || declared === undefined) {
      problems.push(`declared-missing:${label}`);
    } else if (declared !== actual) {
      problems.push(`declared-mismatch:${label}:declared-${declared}-actual-${actual}`);
    }
  };
  checkDeclared('total', header?.declaredTotal, records.length);
  checkDeclared('users', header?.declaredUsers, userIds.size);
  for (const tier of MEMBERSHIP_TIERS) {
    checkDeclared(`byTier.${tier}`, header?.declaredByTier?.[tier], byTier[tier]);
  }
  for (const kind of MEMBERSHIP_REPORT_KINDS) {
    checkDeclared(`byKind.${kind}`, header?.declaredByKind?.[kind], byKind[kind]);
  }

  const fingerprint = computeMembershipReportFingerprint(header, records);
  if (!header?.declaredFingerprint) {
    problems.push('declared-missing:fingerprint');
  } else if (header.declaredFingerprint !== fingerprint) {
    problems.push('fingerprint-mismatch');
  }

  let stale: boolean | null = null;
  const now = parseTime(options.now);
  if (options.now !== undefined && now === null) problems.push('now-bad');
  if (now !== null && generated !== null) {
    const maxAge = options.maxAgeMinutes ?? 24 * 60;
    if (!Number.isFinite(maxAge) || maxAge <= 0) {
      problems.push('max-age-invalid');
    } else {
      stale = now - generated > maxAge * 60_000;
      if (stale) problems.push('report-stale');
      if (now < generated) problems.push('generated-in-future');
    }
  }

  return {
    reportId: header?.reportId ?? '',
    total: records.length,
    users: userIds.size,
    byTier,
    byKind,
    userAiRecordIds,
    periodComplete,
    stale,
    fingerprint,
    problems,
    reportReady: problems.length === 0,
    sameReportForUserAndAi: true,
    revenue: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface MembershipReportBuildResult {
  header: MembershipReportHeader;
  evaluation: MembershipReportEvaluation;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 生成报告表头(声明数与指纹由明细重算填):开关关/周期未完/
 * 明细有问题一律抛(fail-closed),不生成带病报告。生成≠已收费。
 */
export function buildMembershipReport(
  input: {
    reportId: string;
    periodStart: string;
    periodEnd: string;
    generatedAt: string;
    evidenceRef: string;
  },
  records: readonly MembershipReportRecord[],
  config: MembershipReportConfig = {},
): MembershipReportBuildResult {
  if (config.enabled !== true) {
    throw new Error('membership report disabled (fail-closed)');
  }
  const draft: MembershipReportHeader = { ...input };
  const probe = evaluateMembershipReport(draft, records);
  const realProblems = probe.problems.filter((p) => !p.startsWith('declared-'));
  if (realProblems.length > 0) {
    throw new Error(`membership report rejected: ${realProblems.join(',')}`);
  }
  const header: MembershipReportHeader = {
    ...input,
    declaredTotal: probe.total,
    declaredUsers: probe.users,
    declaredByTier: { ...probe.byTier },
    declaredByKind: { ...probe.byKind },
    declaredFingerprint: probe.fingerprint,
  };
  const evaluation = evaluateMembershipReport(header, records);
  if (!evaluation.reportReady) {
    throw new Error(`membership report rejected: ${evaluation.problems.join(',')}`);
  }
  return {
    header,
    evaluation,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 报告就绪断言:开关关/任一问题一律抛并逐项点名。 */
export function assertMembershipReportReady(
  header: MembershipReportHeader,
  records: readonly MembershipReportRecord[],
  config: MembershipReportConfig & { now?: string } = {},
): MembershipReportEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership report disabled (fail-closed)');
  }
  const ev = evaluateMembershipReport(header, records, {
    now: config.now,
    maxAgeMinutes: config.maxAgeMinutes,
  });
  if (!ev.reportReady) {
    throw new Error(`membership report not ready: ${ev.problems.join(',')}`);
  }
  return ev;
}
