// 意义引擎总线会员留存片 · 新功能(liudi-new-s6w112-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员留存口径模型,不真收费、不真开通、不真追踪用户、不碰 D1、
//   不部署。留存判定备齐≠已真留存≠已收费≠已送达,金额不出现
//   不计算,price=null。留存只回答「锚点后第 N 天,已成熟样本里
//   还剩多少」,不直接产生任何权益。
// - 与队列/漏斗/旅程片分工:队列管同一入队窗逐期矩阵,漏斗管逐
//   阶段到达转化,旅程管单个用户序列;本片管留存定义本身——
//   定义混报、分母掺未成熟样本、排除无证据,留存率全不可信。
// - 定义三类登记不自创,分开不混报:classic(恰第 N 天窗内有
//   观察)/rolling(第 N 天及以后任一观察)/bracket(第 N 天起
//   宽限窗内观察,宽限天数配置注入)。观察类三类同样分开:
//   active(活动证据)/paid(付费档+同意证据)/renewed(续费
//   证据);免费档冒充付费留存恒挡,无续费证据不计续费留存。
// - 检查点天数配置注入(严格递增正整数),未配置不下结论;
//   门槛逐检查点配置注入,未注入恒 null 不垫判定,不四舍五入
//   凑过线。数值不写死,改数值不重新发布。
// - 分母只算已成熟样本(censoring):锚点+检查点(区间定义另加
//   宽限窗)未走完的样本不进分母、单列 censored 计数;分母为
//   零率恒 null。拿未成熟样本垫分母压低或抬高留存恒挡。
// - 排除须有据:测试/内部/已删号/同意撤回四类登记,排除须证据
//   引用,无证据排除不采信仍进分母;被排除样本不得再有观察
//   冒充留存。同意撤回后观察恒挡。
// - 用户 AI 与用户同一权限同一开关,不另开 AI 留存账,
//   actorUserId 须等于样本用户。原文码/IP/设备号不进账,只存
//   证据引用。样本/用户/幂等重复逐件点名防双计。
// - 流失与召回分开数:流失窗天数配置注入,相邻活跃观察间隔超
//   窗判一次流失,流失后又有观察判召回;未配置两数恒 null
//   不垫。流失不冲抵留存,召回不冒充从未流失。
// - 分段按锚点档位报末检查点留存,分段分母和须等于总分母,
//   分段分母零率恒 null。声明分母/留存数/指纹重算全等,空批
//   恒不通过。指纹 FNV-1a 轻哈希,不冒充签名。
// - 批量比较须同定义、同观察类、同检查点集,不一致逐件点名
//   incomparable,不拿经典留存比滚动留存;同用户跨报告重复
//   逐件点名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 留存定义三类登记:分开不混报。 */
export const RETENTION_DEFINITIONS = ['classic', 'rolling', 'bracket'] as const;
export type RetentionDefinition = (typeof RETENTION_DEFINITIONS)[number];

/** 观察类三类登记:分开不混报。 */
export const RETENTION_OBSERVATION_KINDS = ['active', 'paid', 'renewed'] as const;
export type RetentionObservationKind = (typeof RETENTION_OBSERVATION_KINDS)[number];

/** 排除成因四类登记:无证据排除不采信。 */
export const RETENTION_EXCLUSION_REASONS = [
  'test-account', 'internal-account', 'deleted-account', 'consent-withdrawn',
] as const;
export type RetentionExclusionReason = (typeof RETENTION_EXCLUSION_REASONS)[number];

/** 一次观察:只记类/时刻/档位/证据引用,不记原文标识不记金额。 */
export interface RetentionObservation {
  kind: RetentionObservationKind;
  observedAt: string;
  tier?: MembershipTier | null;
  evidenceRef?: string | null;
  consentEvidenceRef?: string | null;
  renewalEvidenceRef?: string | null;
}

/** 一名留存样本:锚点定检查点成熟,观察定留存。 */
export interface MembershipRetentionSubject {
  subjectId: string;
  userId: string;
  /** 行为人用户;用户 AI 与用户同一权限,须等于 userId。 */
  actorUserId?: string | null;
  /** 锚点时刻(注册/开通等,由调用方登记,不自创)。 */
  anchorAt: string;
  anchorTier: MembershipTier;
  observations: RetentionObservation[];
  exclusionReason?: RetentionExclusionReason | null;
  exclusionEvidenceRef?: string | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一份留存报告:声明定义/观察类/检查点集须与配置对版才可比。 */
export interface MembershipRetentionReport {
  reportId: string;
  definition: RetentionDefinition;
  observationKind: RetentionObservationKind;
  checkpointDays: number[];
  subjects: MembershipRetentionSubject[];
  declaredEligibleByCheckpoint?: Record<number, number> | null;
  declaredRetainedByCheckpoint?: Record<number, number> | null;
  declaredFingerprint?: string | null;
}

export interface RetentionConfig {
  enabled: boolean;
  definition: RetentionDefinition;
  observationKind: RetentionObservationKind;
  /** 检查点天数(严格递增正整数);未配置不下结论。 */
  checkpointDays?: number[] | null;
  /** bracket 宽限窗天数;definition=bracket 时必填且 >0。 */
  bracketGraceDays?: number | null;
  /** 末检查点最小已成熟样本;未配置不下结论。 */
  minEligible?: number | null;
  /** 逐检查点留存率下限(0..1);未注入恒 null 不垫判定。 */
  thresholds?: Record<number, number> | null;
  /** 流失窗天数;未配置流失/召回数恒 null。 */
  churnWindowDays?: number | null;
}

export type RetentionState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface RetentionCheckpointVerdict {
  checkpointDays: number;
  /** 已成熟分母(排除且未成熟者不进)。 */
  eligible: number;
  retained: number;
  /** 未成熟样本数,单列不进分母。 */
  censored: number;
  rate: number | null;
  threshold: number | null;
}

export interface RetentionVerdict {
  reportId: string;
  state: RetentionState;
  blockers: string[];
  subjects: number;
  excluded: number;
  checkpoints: RetentionCheckpointVerdict[];
  /** 末检查点分段(锚点档位)留存;分母零率恒 null。 */
  segmentRates: Record<MembershipTier, { eligible: number; retained: number; rate: number | null }>;
  churnEvents: number | null;
  resurrectionEvents: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface RetentionSummary {
  reports: number;
  totalSubjects: number;
  /** 逐检查点加权留存率(留存和/分母和);分母零恒 null。 */
  rateByCheckpoint: Record<number, number | null>;
  immatureReports: string[];
  insufficientReports: string[];
  invalidReports: string[];
  incomparableReports: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;

function parseTime(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

function rate(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

function validCheckpoints(days: number[] | null | undefined): days is number[] {
  return Array.isArray(days) && days.length > 0
    && days.every((d, i) => Number.isInteger(d) && d > 0 && (i === 0 || d > days[i - 1]));
}

/** 观察是否算数:类对版且专属件齐(付费须付费档+同意,续费须证据)。 */
function observationCounts(
  obs: RetentionObservation,
  kind: RetentionObservationKind,
): boolean {
  if (obs.kind !== kind || !obs.evidenceRef) return false;
  if (kind === 'paid') {
    return !!obs.tier && obs.tier !== 'free' && !!obs.consentEvidenceRef;
  }
  if (kind === 'renewed') return !!obs.renewalEvidenceRef;
  return true;
}

export function judgeMembershipRetention(
  report: MembershipRetentionReport,
  nowIso: string,
  config: RetentionConfig,
): RetentionVerdict {
  const blockers: string[] = [];
  const now = parseTime(nowIso);
  if (now === null) throw new Error('invalid now');
  if (!report.reportId) blockers.push('report-id-missing');
  if (report.subjects.length === 0) blockers.push('empty-report');
  if (!RETENTION_DEFINITIONS.includes(report.definition)) blockers.push('definition-unregistered');
  else if (report.definition !== config.definition) blockers.push('definition-mismatch-config');
  if (!RETENTION_OBSERVATION_KINDS.includes(report.observationKind)) blockers.push('observation-kind-unregistered');
  else if (report.observationKind !== config.observationKind) blockers.push('observation-kind-mismatch-config');

  const checkpoints = validCheckpoints(config.checkpointDays) ? config.checkpointDays : null;
  if (checkpoints === null) blockers.push('checkpoint-days-unconfigured-or-invalid');
  else if (JSON.stringify(report.checkpointDays) !== JSON.stringify(checkpoints)) {
    blockers.push('checkpoint-days-mismatch-config');
  }
  const grace = config.bracketGraceDays ?? null;
  if (config.definition === 'bracket') {
    if (grace === null) blockers.push('bracket-grace-days-unconfigured');
    else if (!(grace > 0)) blockers.push('bracket-grace-days-out-of-range');
  }

  const seenSubjects = new Set<string>();
  const seenUsers = new Set<string>();
  const seenIdem = new Set<string>();
  interface Prepared {
    subject: MembershipRetentionSubject;
    anchor: number | null;
    excluded: boolean;
    /** 算数的观察时刻(毫秒,升序)。 */
    countedAt: number[];
    activeAt: number[];
  }
  const prepared: Prepared[] = [];
  let excluded = 0;

  for (const s of report.subjects) {
    const tag = s.subjectId || '(no-id)';
    if (!s.subjectId) blockers.push('subject-id-missing');
    else if (seenSubjects.has(s.subjectId)) blockers.push(`duplicate-subject:${tag}`);
    seenSubjects.add(s.subjectId);
    if (!s.userId) blockers.push(`user-missing:${tag}`);
    else if (seenUsers.has(s.userId)) blockers.push(`duplicate-user-in-report:${s.userId}`);
    seenUsers.add(s.userId);
    if (s.actorUserId != null && s.actorUserId !== s.userId) {
      blockers.push(`actor-not-same-user:${tag}`);
    }
    if (s.idempotencyKey) {
      if (seenIdem.has(s.idempotencyKey)) blockers.push(`duplicate-idempotency:${tag}`);
      seenIdem.add(s.idempotencyKey);
    } else blockers.push(`idempotency-missing:${tag}`);
    if (s.rawCode) blockers.push(`raw-code-in-ledger:${tag}`);
    if (s.rawIp) blockers.push(`raw-ip-in-ledger:${tag}`);
    if (s.rawDeviceId) blockers.push(`raw-device-in-ledger:${tag}`);
    if (!MEMBERSHIP_TIERS.includes(s.anchorTier)) blockers.push(`anchor-tier-unregistered:${tag}`);

    const anchor = parseTime(s.anchorAt);
    if (anchor === null) blockers.push(`anchor-at-invalid:${tag}`);
    else if (anchor > now) blockers.push(`anchor-in-future:${tag}`);

    let isExcluded = false;
    if (s.exclusionReason != null) {
      if (!RETENTION_EXCLUSION_REASONS.includes(s.exclusionReason)) {
        blockers.push(`exclusion-reason-unregistered:${tag}`);
      } else if (!s.exclusionEvidenceRef) {
        blockers.push(`exclusion-evidence-missing:${tag}`);
      } else isExcluded = true;
    }
    if (isExcluded) {
      excluded += 1;
      if (s.observations.length > 0) blockers.push(`excluded-subject-has-observations:${tag}`);
    }

    const countedAt: number[] = [];
    const activeAt: number[] = [];
    const seenObs = new Set<string>();
    for (const obs of s.observations) {
      if (!RETENTION_OBSERVATION_KINDS.includes(obs.kind)) {
        blockers.push(`observation-kind-unregistered:${tag}`);
        continue;
      }
      if (obs.tier != null && !MEMBERSHIP_TIERS.includes(obs.tier)) {
        blockers.push(`tier-unregistered:${tag}`);
      }
      if (!obs.evidenceRef) blockers.push(`evidence-missing:${tag}`);
      if (obs.kind === 'paid') {
        if (!obs.tier || obs.tier === 'free') blockers.push(`paid-retention-tier-must-be-paid:${tag}`);
        if (!obs.consentEvidenceRef) blockers.push(`paid-retention-consent-missing:${tag}`);
      }
      if (obs.kind === 'renewed' && !obs.renewalEvidenceRef) {
        blockers.push(`renewed-retention-evidence-missing:${tag}`);
      }
      const at = parseTime(obs.observedAt);
      if (at === null) { blockers.push(`observed-at-invalid:${tag}`); continue; }
      if (at > now) blockers.push(`observed-in-future:${tag}`);
      if (anchor !== null && at < anchor) blockers.push(`observed-before-anchor:${tag}`);
      const key = `${obs.kind}:${at}`;
      if (seenObs.has(key)) blockers.push(`duplicate-observation:${tag}`);
      seenObs.add(key);
      if (obs.kind === 'active' && obs.evidenceRef) activeAt.push(at);
      if (observationCounts(obs, config.observationKind)) countedAt.push(at);
    }
    countedAt.sort((a, b) => a - b);
    activeAt.sort((a, b) => a - b);
    prepared.push({ subject: s, anchor, excluded: isExcluded, countedAt, activeAt });
  }

  // 逐检查点:分母只算已成熟,未成熟单列 censored。
  const checkpointVerdicts: RetentionCheckpointVerdict[] = [];
  const lastCheckpoint = checkpoints ? checkpoints[checkpoints.length - 1] : null;
  const segmentRates = Object.fromEntries(MEMBERSHIP_TIERS.map((tier) => [
    tier, { eligible: 0, retained: 0, rate: null as number | null },
  ])) as RetentionVerdict['segmentRates'];

  for (const day of checkpoints ?? []) {
    let eligible = 0;
    let retained = 0;
    let censored = 0;
    for (const p of prepared) {
      if (p.excluded || p.anchor === null) continue;
      const windowStart = p.anchor + day * DAY_MS;
      const windowEnd = config.definition === 'classic'
        ? windowStart + DAY_MS
        : config.definition === 'bracket' && grace !== null && grace > 0
          ? windowStart + grace * DAY_MS
          : null; // rolling:第 N 天及以后,成熟只看锚点+N<=now
      const matureAt = config.definition === 'rolling' ? windowStart : windowEnd;
      if (matureAt === null || matureAt > now) { censored += 1; continue; }
      eligible += 1;
      const hit = config.definition === 'rolling'
        ? p.countedAt.some((at) => at >= windowStart)
        : p.countedAt.some((at) => at >= windowStart && windowEnd !== null && at < windowEnd);
      if (hit) retained += 1;
      if (day === lastCheckpoint && MEMBERSHIP_TIERS.includes(p.subject.anchorTier)) {
        const seg = segmentRates[p.subject.anchorTier];
        seg.eligible += 1;
        if (hit) seg.retained += 1;
      }
    }
    const threshold = config.thresholds?.[day] ?? null;
    const r = rate(retained, eligible);
    if (threshold === null) blockers.push(`retention-threshold-unconfigured:d${day}`);
    else if (threshold < 0 || threshold > 1) blockers.push(`retention-threshold-out-of-range:d${day}`);
    else if (r === null) blockers.push(`retention-rate-undefined:d${day}`);
    else if (r < threshold) blockers.push(`retention-below-threshold:d${day}`);
    const declaredEligible = report.declaredEligibleByCheckpoint?.[day];
    if (declaredEligible != null && declaredEligible !== eligible) {
      blockers.push(`declared-eligible-mismatch:d${day}`);
    }
    const declaredRetained = report.declaredRetainedByCheckpoint?.[day];
    if (declaredRetained != null && declaredRetained !== retained) {
      blockers.push(`declared-retained-mismatch:d${day}`);
    }
    checkpointVerdicts.push({
      checkpointDays: day, eligible, retained, censored, rate: r, threshold,
    });
  }
  for (const tier of MEMBERSHIP_TIERS) {
    const seg = segmentRates[tier];
    seg.rate = rate(seg.retained, seg.eligible);
  }

  // 流失/召回:相邻活跃观察间隔超流失窗判流失,其后观察判召回。
  const churnWindow = config.churnWindowDays ?? null;
  let churnEvents: number | null = null;
  let resurrectionEvents: number | null = null;
  if (churnWindow === null) blockers.push('churn-window-days-unconfigured');
  else if (!(churnWindow > 0)) blockers.push('churn-window-days-out-of-range');
  else {
    churnEvents = 0;
    resurrectionEvents = 0;
    for (const p of prepared) {
      if (p.excluded || p.anchor === null) continue;
      let prev = p.anchor;
      let churned = false;
      for (const at of p.activeAt) {
        if (at - prev > churnWindow * DAY_MS) {
          churnEvents += 1;
          churned = true;
        }
        if (churned) { resurrectionEvents += 1; churned = false; }
        prev = at;
      }
      if (now - prev > churnWindow * DAY_MS) churnEvents += 1;
    }
  }

  const minEligible = config.minEligible ?? null;
  if (minEligible === null) blockers.push('min-eligible-unconfigured');
  const lastVerdict = checkpointVerdicts[checkpointVerdicts.length - 1];
  const sampleSufficient = minEligible !== null && !!lastVerdict
    && lastVerdict.eligible >= minEligible;
  const mature = checkpointVerdicts.length > 0
    && checkpointVerdicts.every((c) => c.eligible > 0);

  const unconfigured = (b: string) => b.includes('unconfigured')
    || b.startsWith('retention-rate-undefined');
  const hardBlockers = blockers.filter((b) => !unconfigured(b));
  let state: RetentionState = 'judged';
  if (hardBlockers.length > 0) state = 'invalid';
  else if (!mature) state = 'immature';
  else if (!sampleSufficient) state = 'insufficient-sample';

  const passed = config.enabled && state === 'judged' && blockers.length === 0;
  return {
    reportId: report.reportId,
    state,
    blockers,
    subjects: report.subjects.length,
    excluded,
    checkpoints: checkpointVerdicts,
    segmentRates,
    churnEvents,
    resurrectionEvents,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function fingerprintOf(reports: MembershipRetentionReport[]): string {
  const canonical = reports
    .map((r) => [
      r.reportId, r.definition, r.observationKind, r.checkpointDays.join(','),
      ...r.subjects.map((s) => [
        s.subjectId, s.userId, s.anchorAt, s.anchorTier, s.exclusionReason ?? '',
        ...s.observations.map((o) => `${o.kind}:${o.observedAt}`).sort(),
      ].join(':')).sort(),
    ].join('|'))
    .sort()
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function summarizeMembershipRetention(
  reports: MembershipRetentionReport[],
  nowIso: string,
  config: RetentionConfig,
  declaration?: { declaredTotal?: number | null; declaredFingerprint?: string | null },
): RetentionSummary {
  const verdicts = reports.map((r) => judgeMembershipRetention(r, nowIso, config));
  const totalSubjects = verdicts.reduce((s, v) => s + v.subjects, 0);

  const userReports = new Map<string, string[]>();
  for (const r of reports) {
    for (const s of r.subjects) {
      const list = userReports.get(s.userId) ?? [];
      list.push(r.reportId);
      userReports.set(s.userId, list);
    }
  }
  const crossDuplicate = [...userReports.values()].some((list) => new Set(list).size > 1);
  const incomparable: string[] = [];
  if (reports.length > 1) {
    const first = reports[0];
    reports.forEach((r) => {
      if (r.definition !== first.definition
        || r.observationKind !== first.observationKind
        || JSON.stringify(r.checkpointDays) !== JSON.stringify(first.checkpointDays)) {
        incomparable.push(r.reportId);
      }
    });
  }

  const rateByCheckpoint: Record<number, number | null> = {};
  for (const day of validCheckpoints(config.checkpointDays) ? config.checkpointDays : []) {
    let num = 0;
    let den = 0;
    for (const v of verdicts) {
      const c = v.checkpoints.find((x) => x.checkpointDays === day);
      if (c) { num += c.retained; den += c.eligible; }
    }
    rateByCheckpoint[day] = rate(num, den);
  }

  const fingerprint = fingerprintOf(reports);
  const declarationOk = (declaration?.declaredTotal == null || declaration.declaredTotal === totalSubjects)
    && (declaration?.declaredFingerprint == null || declaration.declaredFingerprint === fingerprint);
  const passed = config.enabled && reports.length > 0 && declarationOk
    && !crossDuplicate && incomparable.length === 0
    && verdicts.every((v) => v.passed);
  return {
    reports: reports.length,
    totalSubjects,
    rateByCheckpoint,
    immatureReports: verdicts.filter((v) => v.state === 'immature').map((v) => v.reportId),
    insufficientReports: verdicts.filter((v) => v.state === 'insufficient-sample').map((v) => v.reportId),
    invalidReports: verdicts.filter((v) => v.state === 'invalid').map((v) => v.reportId),
    incomparableReports: incomparable,
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertRetentionUsable(
  report: MembershipRetentionReport,
  nowIso: string,
  config: RetentionConfig,
): RetentionVerdict {
  if (!config.enabled) throw new Error('membership retention disabled');
  const verdict = judgeMembershipRetention(report, nowIso, config);
  if (!verdict.passed) {
    throw new Error(`membership retention not usable: ${verdict.state} ${verdict.blockers.join(',')}`);
  }
  return verdict;
}
