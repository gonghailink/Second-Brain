// 意义引擎自动化效率口径 · 真接线新功能片 (liudi-new-s5w215-1225, 2026-12-25)
//
// 管"自动化获取跑得值不值:每次尝试产出多少、成功率多少、
// 单位时间吞吐多少、重复/失败浪费多少、比基线进步还是退步":
// 与成本片分工——成本管花了多少成本单位、每件摊多少;
// 速率管滚动窗跑多快不打爆;本片管产出效率本身:
// 尝试多产出少不许用忙碌冒充高效,重复件不许充产出,
// 无基线不许声称进步,无时长不许编造吞吐。
// - 逐次尝试入账:attempts 逐件带 outcome 与 evidenceRef;
//   yieldPerAttempt = 有效产出/尝试数,successRate =
//   成功尝试/尝试数,itemsPerSuccess 成功为零恒 null。
// - 有效产出:uniqueItemsProduced 注入才算有效,重复件
//   duplicateItems = itemsProduced-unique 单列露出,
//   duplicateRatio 超 maxDuplicateRatio(注入才判定)
//   判 duplicate-waste;未注入 unique 时有效产出恒 null、
//   yield 恒 null,不拿毛产出冒充有效产出。
// - 吞吐:startedAt/finishedAt 必须注入且 finished>started,
//   缺一或倒置判 incomplete(倒置直接抛),throughputPerHour
//   = 有效产出/小时;未注入时长吞吐恒 null 不编造。
// - 浪费:failureRatio = 失败尝试/尝试数,超
//   maxFailureRatio(注入才判定)判 failure-waste;
//   未注入阈值只报实数不判定。
// - 基线对照:baselineYieldPerAttempt 注入才算
//   yieldVsBaseline = yield/baseline 与 improvementRatio,
//   低于 minYieldVsBaseline(注入才判定)判 below-baseline;
//   未注入基线两数恒 null,不声称进步/退步。
// - 门槛:minYieldPerAttempt/minSuccessRate/
//   minThroughputPerHour 注入才判定,跌破逐项判
//   low-yield/low-success-rate/low-throughput;
//   未注入恒不判定,不拿默认值冒充定版门槛。
// - 综合分:compositeWeights(yield/success/throughput
//   三权重)与三基线全注入才算,权重和须为 1 否则抛;
//   任一缺失 compositeScore 恒 null,不编造综合分。
// - 声称对版:declaredYieldPerAttempt 注入逐数对版,
//   不符判 yield-mismatch。
// - 运行须会员开关:效率再高也须 membershipSwitchRef,
//   开关只管资格不提效率。法律保留恒 held-legal。
// - 摘要变更 compromised 优先一切;无尝试恒
//   unknown-no-evidence;覆盖分母未注入恒 null;
//   重复尝试/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进效率账冒充实测。

export interface AutoAcquireEfficiencyAttempt {
  attemptId: string;
  outcome: 'success' | 'failure';
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireEfficiencyCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  attempts: AutoAcquireEfficiencyAttempt[];
  /** 毛产出件数(含重复)。 */
  itemsProduced: number;
  /** 去重后有效产出;未注入时 yield 恒 null。 */
  uniqueItemsProduced?: number | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  declaredYieldPerAttempt?: number | null;
  now: string;
}

export interface AutoAcquireEfficiencyConfig {
  minYieldPerAttempt?: number;
  minSuccessRate?: number;
  minThroughputPerHour?: number;
  maxFailureRatio?: number;
  maxDuplicateRatio?: number;
  baselineYieldPerAttempt?: number;
  baselineSuccessRate?: number;
  baselineThroughputPerHour?: number;
  minYieldVsBaseline?: number;
  compositeWeights?: { yield: number; success: number; throughput: number };
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireEfficiencyVerdict =
  | 'efficient'
  | 'incomplete'
  | 'yield-mismatch'
  | 'low-yield'
  | 'low-success-rate'
  | 'low-throughput'
  | 'failure-waste'
  | 'duplicate-waste'
  | 'below-baseline'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireEfficiencyResult {
  jobId: string;
  verdict: AutoAcquireEfficiencyVerdict;
  attempts: number;
  successes: number;
  failures: number;
  successRate: number | null;
  failureRatio: number | null;
  effectiveItems: number | null;
  duplicateItems: number | null;
  duplicateRatio: number | null;
  yieldPerAttempt: number | null;
  itemsPerSuccess: number | null;
  durationMs: number | null;
  throughputPerHour: number | null;
  yieldVsBaseline: number | null;
  improvementRatio: number | null;
  compositeScore: number | null;
  problems: string[];
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CREDENTIAL_KEYS = ['credential', 'token', 'secret', 'password', 'apiKey', 'rawSecret'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

function assertNoCredentialKeys(obj: unknown, path: string): void {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (CREDENTIAL_KEYS.includes(k)) throw new Error(`credential field forbidden: ${path}.${k}`);
      assertNoCredentialKeys(v, `${path}.${k}`);
    }
  }
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireEfficiency(
  c: AutoAcquireEfficiencyCase,
  config: AutoAcquireEfficiencyConfig = {},
  enabled = false,
): AutoAcquireEfficiencyResult {
  assertNoCredentialKeys(c, 'case');
  if (!DIGEST_RE.test(c.payloadDigest) || !DIGEST_RE.test(c.currentDigest)) {
    throw new Error('digest must be 64 hex chars');
  }
  if (!Number.isInteger(c.itemsProduced) || c.itemsProduced < 0) {
    throw new Error('itemsProduced must be non-negative integer');
  }
  if (c.uniqueItemsProduced != null) {
    if (!Number.isInteger(c.uniqueItemsProduced) || c.uniqueItemsProduced < 0) {
      throw new Error('uniqueItemsProduced must be non-negative integer');
    }
    if (c.uniqueItemsProduced > c.itemsProduced) {
      throw new Error('uniqueItemsProduced must not exceed itemsProduced');
    }
  }
  const seen = new Set<string>();
  let successes = 0;
  for (const a of c.attempts) {
    if (seen.has(a.attemptId)) throw new Error(`duplicate attemptId: ${a.attemptId}`);
    seen.add(a.attemptId);
    if (!a.evidenceRef) throw new Error(`attempt missing evidenceRef: ${a.attemptId}`);
    if (a.outcome === 'success') successes++;
    else if (a.outcome !== 'failure') throw new Error(`unknown outcome: ${a.outcome}`);
    if (Date.parse(a.at) > Date.parse(c.now)) throw new Error(`future attempt: ${a.attemptId}`);
  }
  let durationMs: number | null = null;
  if (c.startedAt != null && c.finishedAt != null) {
    durationMs = Date.parse(c.finishedAt) - Date.parse(c.startedAt);
    if (!(durationMs > 0)) throw new Error('finishedAt must be after startedAt');
    if (Date.parse(c.finishedAt) > Date.parse(c.now)) throw new Error('future finishedAt');
  }
  for (const [k, v] of Object.entries(config)) {
    if (typeof v === 'number' && !(v >= 0)) throw new Error(`config ${k} must be >= 0`);
  }
  if (config.compositeWeights) {
    const w = config.compositeWeights;
    if (!(w.yield >= 0 && w.success >= 0 && w.throughput >= 0)) {
      throw new Error('compositeWeights must be >= 0');
    }
    if (Math.abs(w.yield + w.success + w.throughput - 1) > 1e-9) {
      throw new Error('compositeWeights must sum to 1');
    }
  }

  const problems: string[] = [];
  const attempts = c.attempts.length;
  const failures = attempts - successes;
  const successRate = attempts === 0 ? null : successes / attempts;
  const failureRatio = attempts === 0 ? null : failures / attempts;
  const effective = c.uniqueItemsProduced ?? null;
  const duplicateItems = effective === null ? null : c.itemsProduced - effective;
  const duplicateRatio =
    duplicateItems === null || c.itemsProduced === 0 ? null : duplicateItems / c.itemsProduced;
  const yieldPerAttempt =
    effective === null || attempts === 0 ? null : effective / attempts;
  const itemsPerSuccess =
    effective === null || successes === 0 ? null : effective / successes;
  const throughputPerHour =
    effective === null || durationMs === null ? null : effective / (durationMs / 3_600_000);
  const yieldVsBaseline =
    yieldPerAttempt === null || !config.baselineYieldPerAttempt
      ? null
      : yieldPerAttempt / config.baselineYieldPerAttempt;
  const improvementRatio = yieldVsBaseline === null ? null : yieldVsBaseline - 1;
  const compositeScore =
    config.compositeWeights &&
    yieldVsBaseline !== null &&
    successRate !== null &&
    config.baselineSuccessRate &&
    throughputPerHour !== null &&
    config.baselineThroughputPerHour
      ? config.compositeWeights.yield * yieldVsBaseline +
        config.compositeWeights.success * (successRate / config.baselineSuccessRate) +
        config.compositeWeights.throughput *
          (throughputPerHour / config.baselineThroughputPerHour)
      : null;

  let verdict: AutoAcquireEfficiencyVerdict = 'efficient';
  if (c.payloadDigest !== c.currentDigest) {
    verdict = 'compromised';
    problems.push('digest-changed');
  } else if (c.legalHold) {
    verdict = 'held-legal';
    problems.push('legal-hold');
  } else if (attempts === 0) {
    verdict = 'unknown-no-evidence';
    problems.push('no-attempts');
  } else if (effective === null || durationMs === null) {
    verdict = 'incomplete';
    if (effective === null) problems.push('unique-items-not-injected');
    if (durationMs === null) problems.push('duration-not-injected');
  } else if (
    c.declaredYieldPerAttempt != null &&
    yieldPerAttempt !== null &&
    Math.abs(c.declaredYieldPerAttempt - yieldPerAttempt) > 1e-9
  ) {
    verdict = 'yield-mismatch';
    problems.push(`declared ${c.declaredYieldPerAttempt} != recomputed ${yieldPerAttempt}`);
  }
  if (verdict === 'efficient' && duplicateRatio !== null &&
      config.maxDuplicateRatio !== undefined && duplicateRatio > config.maxDuplicateRatio) {
    verdict = 'duplicate-waste';
    problems.push(`duplicate ratio ${duplicateRatio} > ${config.maxDuplicateRatio}`);
  }
  if (verdict === 'efficient' && failureRatio !== null &&
      config.maxFailureRatio !== undefined && failureRatio > config.maxFailureRatio) {
    verdict = 'failure-waste';
    problems.push(`failure ratio ${failureRatio} > ${config.maxFailureRatio}`);
  }
  if (verdict === 'efficient' && yieldPerAttempt !== null &&
      config.minYieldPerAttempt !== undefined && yieldPerAttempt < config.minYieldPerAttempt) {
    verdict = 'low-yield';
    problems.push(`yield ${yieldPerAttempt} < ${config.minYieldPerAttempt}`);
  }
  if (verdict === 'efficient' && successRate !== null &&
      config.minSuccessRate !== undefined && successRate < config.minSuccessRate) {
    verdict = 'low-success-rate';
    problems.push(`success rate ${successRate} < ${config.minSuccessRate}`);
  }
  if (verdict === 'efficient' && throughputPerHour !== null &&
      config.minThroughputPerHour !== undefined &&
      throughputPerHour < config.minThroughputPerHour) {
    verdict = 'low-throughput';
    problems.push(`throughput ${throughputPerHour} < ${config.minThroughputPerHour}`);
  }
  if (verdict === 'efficient' && yieldVsBaseline !== null &&
      config.minYieldVsBaseline !== undefined && yieldVsBaseline < config.minYieldVsBaseline) {
    verdict = 'below-baseline';
    problems.push(`yield vs baseline ${yieldVsBaseline} < ${config.minYieldVsBaseline}`);
  }
  if (verdict === 'efficient' && !c.membershipSwitchRef) {
    verdict = 'membership-switch-missing';
    problems.push('membership-switch-missing');
  }

  return {
    jobId: c.jobId,
    verdict,
    attempts,
    successes,
    failures,
    successRate,
    failureRatio,
    effectiveItems: effective,
    duplicateItems,
    duplicateRatio,
    yieldPerAttempt,
    itemsPerSuccess,
    durationMs,
    throughputPerHour,
    yieldVsBaseline,
    improvementRatio,
    compositeScore,
    problems,
    runAllowed: false,
    passed: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireEfficiencySummary {
  jobs: number;
  coverageRatio: number | null;
  meanYieldPerAttempt: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  results: AutoAcquireEfficiencyResult[];
  passed: false;
}

export function summarizeAutoAcquireEfficiency(
  cases: AutoAcquireEfficiencyCase[],
  config: AutoAcquireEfficiencyConfig = {},
  enabled = false,
): AutoAcquireEfficiencySummary {
  const results = cases.map((c) => evaluateAutoAcquireEfficiency(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const yields = results.map((r) => r.yieldPerAttempt).filter((y): y is number => y !== null);
  const fingerprint = fnv1a(
    results.map((r) => `${r.jobId}:${r.verdict}:${r.yieldPerAttempt}`).join('|'),
  );
  return {
    jobs: cases.length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    meanYieldPerAttempt:
      yields.length === 0 ? null : yields.reduce((a, b) => a + b, 0) / yields.length,
    fingerprint,
    fingerprintMatches:
      config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint,
    duplicateAssets,
    results,
    passed: false,
  };
}

export function assertAutoAcquireEfficiencyClear(
  result: AutoAcquireEfficiencyResult,
  enabled = false,
): void {
  if (!enabled) throw new Error('auto-acquire efficiency gate is disabled (default off)');
  if (result.verdict !== 'efficient') throw new Error(`efficiency not clear: ${result.verdict}`);
}
