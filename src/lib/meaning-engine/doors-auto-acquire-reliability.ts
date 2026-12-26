// 数据源自动化获取可靠性口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w194-1225)
//
// 与可用性片(availability)/连续性片(continuity)/复原片(recovery)/
// 健康分片(source-health-score)/抖动片(source-flap)的分工:可用性管
// 观察窗内可用了多少分钟,连续性管跨轮次进度有没有丢,复原管事故后
// 凭什么判定能恢复,健康分管单源综合评分,抖动管状态翻转;本片管
// 可靠性本身——一轮轮真跑下来成功多少、失败多少、平均多久坏一次、
// 坏了多久修好、连败多长、是不是越跑越差。跑完≠成功,没报错≠成功,
// 降级跑通≠成功:成功须带目录卡读回证据,无证据成功按 unknown 降级,
// 不许垫高可靠率;样本太少不许报可靠,点估计好看不许冒充下限过线。
// - 观察窗先行:窗起止声明注入,窗未走完判 immature 可靠率恒 null
//   不提前报喜;窗长下限配置注入,太短判 insufficient-window 恒挡。
// - 轮次五分类:每轮观测须标 success/failure/degraded/unknown/
//   censored 与起止时刻,轮与轮不重叠、时刻只进不退、未来恒抛;
//   重叠/窗外轮逐件点名恒挡。unknown/censored 不进可靠率分子分母,
//   单列计数;unknown 占比超配置上限判 unknown-excess 恒挡,不许靠
//   不知道过关;censored(窗内未跑完被截尾)如实单列不算失败。
// - 可靠率口径写死:reliability = success/(success+failure+degraded),
//   分母零恒 null;degraded 不算成功也不藏进失败,单列 degradedRatio,
//   超配置上限判 degraded-excess 恒挡。覆盖率 = 已观测轮数/声明
//   应跑轮数,声明未注入恒 null 不垫,覆盖不足配置下限恒挡。
// - 成功证据:success 轮须带目录卡读回证据引用+时刻,无证据 success
//   按 unknown 降级并点名 unevidenced-success;证据时刻不在轮内
//   同样降级。failure 轮须带成因登记(五类写死)+修复分钟数,无
//   成因失败单列 unexplainedFailures,占比超配置上限恒挡。
// - MTBF/MTTR:MTBF = 观测运行分钟/失败轮数,零失败恒 null 不报
//   无穷大冒充永不坏;MTTR = 修复总分钟/带修复记录的失败轮数,
//   无修复记录恒 null。失败率 failureRate = failure/分母,每百轮
//   失败数逐数报;MTBF 下限/MTTR 上限配置注入,未注入恒 null 不垫。
// - 连败与抖动:最长连续失败 streak 如实报,超配置上限判
//   streak-excess 恒挡;success/failure 交替次数 alternations 单列,
//   交替率超配置上限判 flaky-excess,时好时坏不许靠平均数过关。
// - 趋势分半:观测轮按时刻分前后两半,后半失败率高于前半且差超
//   配置容忍判 trend-worsening 恒挡;任一半分母零趋势恒 null 不垫。
// - 目标与置信下限:可靠率目标配置注入,未注入恒 null 不垫判定;
//   Wilson 置信下限(z 配置注入,默认 1.96)逐数报,下限未过目标
//   判 below-target——样本少时点估计过线也不算可靠。最小样本轮数
//   配置注入,不足判 insufficient-data 恒挡。
// - 核验完成分开:核验人不得是申请人/任一记录席;完成只许指挥官
//   批准且观测轮数达 minRuns(注入),未注入/不足恒挡;有
//   unknown-excess/below-target/immature/streak-excess 恒不许完成。
// - 防双可靠案:案号/幂等键全账唯一;同队列+种类+版本+窗同时只许
//   一笔未终态。凭证/令牌/密钥字段出现直接抛。断连源不计覆盖。
// - 覆盖不垫数:应观测目标队列清单调用方注入,无 completed 案的
//   队列逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账
//   恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/记录/核验/完成/
//   驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进可靠性判定。

export const AUTO_ACQUIRE_RELIABILITY_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireReliabilityKind =
  (typeof AUTO_ACQUIRE_RELIABILITY_KINDS)[number];

export const RELIABILITY_RUN_OUTCOMES = [
  'success', 'failure', 'degraded', 'unknown', 'censored',
] as const;
export type ReliabilityRunOutcome =
  (typeof RELIABILITY_RUN_OUTCOMES)[number];

export const RELIABILITY_FAILURE_CAUSES = [
  'upstream-outage', 'parser-failure', 'gate-blocked',
  'schedule-missed', 'internal-error',
] as const;
export type ReliabilityFailureCause =
  (typeof RELIABILITY_FAILURE_CAUSES)[number];

export type ReliabilityVerdict =
  | 'reliable' | 'immature' | 'insufficient-window'
  | 'insufficient-data' | 'coverage-insufficient'
  | 'unknown-excess' | 'degraded-excess' | 'below-target'
  | 'streak-excess' | 'flaky-excess' | 'trend-worsening'
  | 'mtbf-below-floor' | 'mttr-above-ceiling' | 'compromised';

export interface ReliabilityConfig {
  enabled?: boolean;
  minWindowMinutes?: number;
  minCoverageRatio?: number;
  maxUnknownRatio?: number;
  maxDegradedRatio?: number;
  maxUnexplainedFailureRatio?: number;
  reliabilityTarget?: number;
  wilsonZ?: number;
  minRuns?: number;
  maxFailureStreak?: number;
  maxAlternationRatio?: number;
  maxTrendWorsening?: number;
  minMtbfMinutes?: number;
  maxMttrMinutes?: number;
}

export interface ReliabilityRunInput {
  runId: string;
  outcome: ReliabilityRunOutcome;
  startAt: string;
  endAt: string;
  recordedBy: string;
  readbackRef?: string;
  readbackAt?: string;
  failureCause?: ReliabilityFailureCause;
  repairMinutes?: number;
}

export interface ReliabilityCaseInput {
  caseId: string;
  idempotencyKey: string;
  queueId: string;
  kind: AutoAcquireReliabilityKind;
  version: string;
  windowStartAt: string;
  windowEndAt: string;
  applicant: string;
  declaredExpectedRuns?: number;
  declaredSuccessRuns?: number;
  declaredFailureRuns?: number;
}

interface RunRecord extends ReliabilityRunInput {
  minutes: number;
  effectiveOutcome: ReliabilityRunOutcome;
  flags: string[];
}

interface CaseRecord {
  input: ReliabilityCaseInput;
  status: 'planned' | 'verified' | 'completed' | 'rejected' | 'aborted';
  runs: RunRecord[];
  fingerprint: string;
  prevFingerprint: string;
  verifiedBy?: string;
  completedBy?: string;
}

const CREDENTIAL_KEYS = [
  'credential', 'credentials', 'token', 'secret', 'password',
  'apiKey', 'api_key', 'privateKey', 'accessKey',
];

function assertNoCredentials(obj: unknown, where: string): void {
  if (obj === null || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (CREDENTIAL_KEYS.includes(k)) {
      throw new Error(`credential field forbidden in ${where}: ${k}`);
    }
    if (v !== null && typeof v === 'object') assertNoCredentials(v, where);
  }
}

function parseTime(s: string, field: string): number {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new Error(`bad time ${field}: ${s}`);
  return t;
}

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function headerFingerprint(input: ReliabilityCaseInput, prev: string): string {
  return fnv1a([
    prev, input.caseId, input.idempotencyKey, input.queueId, input.kind,
    input.version, input.windowStartAt, input.windowEndAt, input.applicant,
    String(input.declaredExpectedRuns ?? ''),
    String(input.declaredSuccessRuns ?? ''),
    String(input.declaredFailureRuns ?? ''),
  ].join('|'));
}

function wilsonLower(success: number, total: number, z: number): number | null {
  if (total === 0) return null;
  const p = success / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const centre = p + z2 / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total);
  return (centre - margin) / denom;
}

export interface ReliabilityCaseReport {
  caseId: string;
  queueId: string;
  kind: AutoAcquireReliabilityKind;
  status: CaseRecord['status'];
  verdict: ReliabilityVerdict;
  windowMinutes: number;
  runCount: number;
  successRuns: number;
  failureRuns: number;
  degradedRuns: number;
  unknownRuns: number;
  censoredRuns: number;
  reliability: number | null;
  wilsonLowerBound: number | null;
  reliabilityTarget: number | null;
  failureRate: number | null;
  failuresPer100Runs: number | null;
  degradedRatio: number | null;
  unknownRatio: number | null;
  coverageRatio: number | null;
  mtbfMinutes: number | null;
  mttrMinutes: number | null;
  maxFailureStreak: number;
  alternations: number;
  alternationRatio: number | null;
  firstHalfFailureRate: number | null;
  secondHalfFailureRate: number | null;
  unexplainedFailures: number;
  flags: string[];
  passed: boolean;
}

export interface ReliabilitySummary {
  enabled: boolean;
  caseCount: number;
  completedCount: number;
  verdictCounts: Record<string, number>;
  uncoveredQueues: string[];
  coverageRate: number | null;
  tamperedCaseIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export class AutoAcquireReliabilityLedger {
  private readonly config: ReliabilityConfig;
  private readonly cases = new Map<string, CaseRecord>();
  private readonly idempotency = new Set<string>();
  private lastFingerprint = 'genesis';

  constructor(config: ReliabilityConfig = {}) {
    if (config.reliabilityTarget !== undefined &&
        !(config.reliabilityTarget > 0 && config.reliabilityTarget < 1)) {
      throw new Error('reliabilityTarget must be in (0,1)');
    }
    for (const k of ['minCoverageRatio', 'maxUnknownRatio',
      'maxDegradedRatio', 'maxUnexplainedFailureRatio',
      'maxAlternationRatio', 'maxTrendWorsening'] as const) {
      const v = config[k];
      if (v !== undefined && !(v >= 0 && v <= 1)) {
        throw new Error(`${k} must be in [0,1]`);
      }
    }
    if (config.wilsonZ !== undefined && !(config.wilsonZ > 0)) {
      throw new Error('wilsonZ must be positive');
    }
    if (config.maxFailureStreak !== undefined &&
        !(Number.isInteger(config.maxFailureStreak) &&
          config.maxFailureStreak >= 0)) {
      throw new Error('maxFailureStreak must be a non-negative integer');
    }
    this.config = config;
  }

  private assertEnabled(op: string): void {
    if (!this.config.enabled) {
      throw new Error(`reliability ledger disabled (fail-closed): ${op}`);
    }
  }

  plan(input: ReliabilityCaseInput): void {
    this.assertEnabled('plan');
    assertNoCredentials(input, 'plan');
    if (!AUTO_ACQUIRE_RELIABILITY_KINDS.includes(input.kind)) {
      throw new Error(`bad kind: ${input.kind}`);
    }
    if (this.cases.has(input.caseId)) throw new Error(`duplicate case: ${input.caseId}`);
    if (this.idempotency.has(input.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey: ${input.idempotencyKey}`);
    }
    const ws = parseTime(input.windowStartAt, 'windowStartAt');
    const we = parseTime(input.windowEndAt, 'windowEndAt');
    if (we <= ws) throw new Error('windowEndAt must be after windowStartAt');
    for (const c of this.cases.values()) {
      if (c.input.queueId === input.queueId && c.input.kind === input.kind &&
          c.input.version === input.version &&
          c.input.windowStartAt === input.windowStartAt &&
          c.input.windowEndAt === input.windowEndAt &&
          (c.status === 'planned' || c.status === 'verified')) {
        throw new Error(`active reliability case exists for ${input.queueId}/${input.kind}`);
      }
    }
    const prev = this.lastFingerprint;
    const fp = headerFingerprint(input, prev);
    this.cases.set(input.caseId, {
      input, status: 'planned', runs: [],
      fingerprint: fp, prevFingerprint: prev,
    });
    this.idempotency.add(input.idempotencyKey);
    this.lastFingerprint = fp;
  }

  record(caseId: string, run: ReliabilityRunInput, nowIso: string): void {
    this.assertEnabled('record');
    assertNoCredentials(run, 'record');
    const c = this.mustCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (!RELIABILITY_RUN_OUTCOMES.includes(run.outcome)) {
      throw new Error(`bad outcome: ${run.outcome}`);
    }
    if (c.runs.some((r) => r.runId === run.runId)) {
      throw new Error(`duplicate run: ${run.runId}`);
    }
    const now = parseTime(nowIso, 'now');
    const start = parseTime(run.startAt, 'startAt');
    const end = parseTime(run.endAt, 'endAt');
    if (end <= start) throw new Error('run endAt must be after startAt');
    if (end > now) throw new Error('run in future');
    const ws = parseTime(c.input.windowStartAt, 'windowStartAt');
    const we = parseTime(c.input.windowEndAt, 'windowEndAt');
    if (start < ws || end > we) throw new Error('run outside window');
    for (const r of c.runs) {
      const rs = parseTime(r.startAt, 'startAt');
      const re = parseTime(r.endAt, 'endAt');
      if (start < re && rs < end) throw new Error(`run overlaps ${r.runId}`);
    }
    if (run.repairMinutes !== undefined &&
        !(Number.isFinite(run.repairMinutes) && run.repairMinutes >= 0)) {
      throw new Error('repairMinutes must be non-negative');
    }
    const minutes = (end - start) / 60000;
    const flags: string[] = [];
    let effective: ReliabilityRunOutcome = run.outcome;
    if (run.outcome === 'success') {
      if (!run.readbackRef || !run.readbackAt) {
        effective = 'unknown';
        flags.push('unevidenced-success');
      } else {
        const at = parseTime(run.readbackAt, 'readbackAt');
        if (at < start || at > end) {
          effective = 'unknown';
          flags.push('readback-outside-run');
        }
      }
    }
    if (run.outcome === 'failure') {
      if (!run.failureCause) {
        flags.push('unexplained-failure');
      } else if (!RELIABILITY_FAILURE_CAUSES.includes(run.failureCause)) {
        throw new Error(`bad failureCause: ${run.failureCause}`);
      }
      if (run.repairMinutes === undefined) flags.push('no-repair-record');
    }
    if (run.outcome !== 'failure' && run.failureCause !== undefined) {
      flags.push('cause-on-non-failure');
    }
    c.runs.push({ ...run, minutes, effectiveOutcome: effective, flags });
  }

  verify(caseId: string, verifiedBy: string): void {
    this.assertEnabled('verify');
    const c = this.mustCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (verifiedBy === c.input.applicant) {
      throw new Error('verifier must not be applicant');
    }
    if (c.runs.some((r) => r.recordedBy === verifiedBy)) {
      throw new Error('verifier must not be a recorder');
    }
    c.status = 'verified';
    c.verifiedBy = verifiedBy;
  }

  complete(caseId: string, completedBy: string, nowIso: string): void {
    this.assertEnabled('complete');
    const c = this.mustCase(caseId);
    if (c.status !== 'verified') throw new Error(`case not verified: ${caseId}`);
    if (completedBy !== 'commander') {
      throw new Error('completion only by commander');
    }
    if (this.config.minRuns === undefined) {
      throw new Error('minRuns not configured: completion blocked');
    }
    if (c.runs.length < this.config.minRuns) {
      throw new Error('runs below minRuns: completion blocked');
    }
    const report = this.report(caseId, nowIso);
    const blocking: ReliabilityVerdict[] = [
      'immature', 'unknown-excess', 'below-target', 'streak-excess',
      'insufficient-data', 'insufficient-window', 'coverage-insufficient',
      'degraded-excess', 'flaky-excess', 'trend-worsening',
      'mtbf-below-floor', 'mttr-above-ceiling', 'compromised',
    ];
    if (blocking.includes(report.verdict)) {
      throw new Error(`verdict ${report.verdict} blocks completion`);
    }
    c.status = 'completed';
    c.completedBy = completedBy;
  }

  reject(caseId: string): void {
    this.assertEnabled('reject');
    const c = this.mustCase(caseId);
    if (c.status === 'completed') throw new Error('completed case cannot reject');
    c.status = 'rejected';
  }

  abort(caseId: string): void {
    this.assertEnabled('abort');
    const c = this.mustCase(caseId);
    if (c.status === 'completed') throw new Error('completed case cannot abort');
    c.status = 'aborted';
  }

  report(caseId: string, nowIso: string): ReliabilityCaseReport {
    const c = this.mustCase(caseId);
    const now = parseTime(nowIso, 'now');
    const ws = parseTime(c.input.windowStartAt, 'windowStartAt');
    const we = parseTime(c.input.windowEndAt, 'windowEndAt');
    const windowMinutes = (we - ws) / 60000;
    const runs = [...c.runs].sort(
      (a, b) => parseTime(a.startAt, 'startAt') - parseTime(b.startAt, 'startAt'));
    const count = (o: ReliabilityRunOutcome) =>
      runs.filter((r) => r.effectiveOutcome === o).length;
    const success = count('success');
    const failure = count('failure');
    const degraded = count('degraded');
    const unknown = count('unknown');
    const censored = count('censored');
    const denom = success + failure + degraded;
    const observed = runs.length;
    const flags: string[] = [];
    for (const r of runs) for (const f of r.flags) {
      if (!flags.includes(f)) flags.push(f);
    }
    const unexplained = runs.filter(
      (r) => r.effectiveOutcome === 'failure' && !r.failureCause).length;
    const reliability = denom === 0 ? null : success / denom;
    const failureRate = denom === 0 ? null : failure / denom;
    const degradedRatio = denom === 0 ? null : degraded / denom;
    const unknownRatio = observed === 0 ? null : unknown / observed;
    const coverageRatio = c.input.declaredExpectedRuns === undefined ||
        c.input.declaredExpectedRuns === 0
      ? null : observed / c.input.declaredExpectedRuns;
    const operatingMinutes = runs
      .filter((r) => r.effectiveOutcome !== 'censored')
      .reduce((s, r) => s + r.minutes, 0);
    const mtbf = failure === 0 ? null : operatingMinutes / failure;
    const repairs = runs.filter(
      (r) => r.effectiveOutcome === 'failure' &&
        r.repairMinutes !== undefined);
    const mttr = repairs.length === 0 ? null
      : repairs.reduce((s, r) => s + (r.repairMinutes ?? 0), 0) / repairs.length;
    let streak = 0;
    let maxStreak = 0;
    let alternations = 0;
    let prevOutcome: ReliabilityRunOutcome | null = null;
    for (const r of runs) {
      if (r.effectiveOutcome === 'failure') {
        streak += 1;
        maxStreak = Math.max(maxStreak, streak);
      } else if (r.effectiveOutcome === 'success' ||
          r.effectiveOutcome === 'degraded') {
        streak = 0;
      }
      if ((r.effectiveOutcome === 'success' ||
            r.effectiveOutcome === 'failure') &&
          (prevOutcome === 'success' || prevOutcome === 'failure') &&
          r.effectiveOutcome !== prevOutcome) {
        alternations += 1;
      }
      if (r.effectiveOutcome === 'success' ||
          r.effectiveOutcome === 'failure') {
        prevOutcome = r.effectiveOutcome;
      }
    }
    const sfCount = success + failure;
    const alternationRatio = sfCount <= 1 ? null
      : alternations / (sfCount - 1);
    const judged = runs.filter((r) =>
      r.effectiveOutcome === 'success' ||
      r.effectiveOutcome === 'failure' ||
      r.effectiveOutcome === 'degraded');
    const half = Math.floor(judged.length / 2);
    const halfRate = (part: RunRecord[]): number | null => {
      if (part.length === 0) return null;
      return part.filter((r) => r.effectiveOutcome === 'failure').length /
        part.length;
    };
    const firstHalf = halfRate(judged.slice(0, half));
    const secondHalf = halfRate(judged.slice(half));
    const z = this.config.wilsonZ ?? 1.96;
    const lower = wilsonLower(success, denom, z);
    const target = this.config.reliabilityTarget ?? null;

    let verdict: ReliabilityVerdict = 'reliable';
    const tampered = headerFingerprint(c.input, c.prevFingerprint) !==
      c.fingerprint;
    if (tampered) verdict = 'compromised';
    else if (now < we) verdict = 'immature';
    else if (this.config.minWindowMinutes !== undefined &&
        windowMinutes < this.config.minWindowMinutes) {
      verdict = 'insufficient-window';
    } else if (denom === 0 ||
        (this.config.minRuns !== undefined && denom < this.config.minRuns)) {
      verdict = 'insufficient-data';
    } else if (this.config.minCoverageRatio !== undefined &&
        (coverageRatio === null ||
          coverageRatio < this.config.minCoverageRatio)) {
      verdict = 'coverage-insufficient';
    } else if (this.config.maxUnknownRatio !== undefined &&
        unknownRatio !== null &&
        unknownRatio > this.config.maxUnknownRatio) {
      verdict = 'unknown-excess';
    } else if (this.config.maxDegradedRatio !== undefined &&
        degradedRatio !== null &&
        degradedRatio > this.config.maxDegradedRatio) {
      verdict = 'degraded-excess';
    } else if (this.config.maxUnexplainedFailureRatio !== undefined &&
        failure > 0 &&
        unexplained / failure > this.config.maxUnexplainedFailureRatio) {
      verdict = 'below-target';
      flags.push('unexplained-failure-excess');
    } else if (this.config.maxFailureStreak !== undefined &&
        maxStreak > this.config.maxFailureStreak) {
      verdict = 'streak-excess';
    } else if (this.config.maxAlternationRatio !== undefined &&
        alternationRatio !== null &&
        alternationRatio > this.config.maxAlternationRatio) {
      verdict = 'flaky-excess';
    } else if (this.config.maxTrendWorsening !== undefined &&
        firstHalf !== null && secondHalf !== null &&
        secondHalf - firstHalf > this.config.maxTrendWorsening) {
      verdict = 'trend-worsening';
    } else if (this.config.minMtbfMinutes !== undefined &&
        mtbf !== null && mtbf < this.config.minMtbfMinutes) {
      verdict = 'mtbf-below-floor';
    } else if (this.config.maxMttrMinutes !== undefined &&
        mttr !== null && mttr > this.config.maxMttrMinutes) {
      verdict = 'mttr-above-ceiling';
    } else if (target !== null &&
        (lower === null || lower < target)) {
      verdict = 'below-target';
    }
    if (c.input.declaredSuccessRuns !== undefined &&
        c.input.declaredSuccessRuns !== success) {
      flags.push('declared-success-mismatch');
    }
    if (c.input.declaredFailureRuns !== undefined &&
        c.input.declaredFailureRuns !== failure) {
      flags.push('declared-failure-mismatch');
    }
    const passed = Boolean(this.config.enabled) &&
      verdict === 'reliable' &&
      !flags.includes('declared-success-mismatch') &&
      !flags.includes('declared-failure-mismatch');
    return {
      caseId, queueId: c.input.queueId, kind: c.input.kind,
      status: c.status, verdict, windowMinutes,
      runCount: observed, successRuns: success, failureRuns: failure,
      degradedRuns: degraded, unknownRuns: unknown,
      censoredRuns: censored,
      reliability: verdict === 'immature' ? null : reliability,
      wilsonLowerBound: verdict === 'immature' ? null : lower,
      reliabilityTarget: target,
      failureRate, failuresPer100Runs:
        failureRate === null ? null : failureRate * 100,
      degradedRatio, unknownRatio, coverageRatio,
      mtbfMinutes: mtbf, mttrMinutes: mttr,
      maxFailureStreak: maxStreak, alternations, alternationRatio,
      firstHalfFailureRate: firstHalf,
      secondHalfFailureRate: secondHalf,
      unexplainedFailures: unexplained,
      flags, passed,
    };
  }

  summary(nowIso: string, expectedQueues?: string[]): ReliabilitySummary {
    const verdictCounts: Record<string, number> = {};
    const tamperedCaseIds: string[] = [];
    let completedCount = 0;
    for (const c of this.cases.values()) {
      const r = this.report(c.input.caseId, nowIso);
      verdictCounts[r.verdict] = (verdictCounts[r.verdict] ?? 0) + 1;
      if (r.verdict === 'compromised') tamperedCaseIds.push(c.input.caseId);
      if (c.status === 'completed') completedCount += 1;
    }
    let uncoveredQueues: string[] = [];
    let coverageRate: number | null = null;
    if (expectedQueues !== undefined && expectedQueues.length > 0) {
      const covered = new Set<string>();
      for (const c of this.cases.values()) {
        if (c.status === 'completed') covered.add(c.input.queueId);
      }
      uncoveredQueues = expectedQueues.filter((q) => !covered.has(q));
      coverageRate =
        (expectedQueues.length - uncoveredQueues.length) /
        expectedQueues.length;
    }
    const passed = Boolean(this.config.enabled) &&
      this.cases.size > 0 && tamperedCaseIds.length === 0 &&
      uncoveredQueues.length === 0 &&
      [...this.cases.values()].every(
        (c) => this.report(c.input.caseId, nowIso).passed);
    return {
      enabled: Boolean(this.config.enabled),
      caseCount: this.cases.size, completedCount, verdictCounts,
      uncoveredQueues, coverageRate, tamperedCaseIds, passed,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }

  private mustCase(caseId: string): CaseRecord {
    const c = this.cases.get(caseId);
    if (!c) throw new Error(`unknown case: ${caseId}`);
    return c;
  }
}
