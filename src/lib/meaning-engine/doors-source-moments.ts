// 意义引擎源矩口径 · 真接线新功能片 (liudi-new-s2w157-1225, 2026-12-25)
//
// 管"源报的一组数的矩算不算数":与偏度/峰度分工——偏度
// 峰度是标准化三、四阶中心矩的专用口径,本片管矩本身——
// 原点矩(绕零)/中心矩(绕均值)/标准化矩(中心矩除
// std^k)三定义有没有混用冒充、阶数与样本数配不配、声称
// 矩值与样本重算对不对版、恒等式有没有被拿来冒充测量
// (一阶中心矩恒零、二阶标准化矩恒一,报出非零/非一即
// 对不上)、零方差时标准化矩未定义有没有拿零冒充。
// 阈值未注入恒不判定不垫;分母为零恒 null。只登记指针
// 不查外部登记簿。
// - 样本先行:每件 values 须有限数;件数低于 minSamples
//   (可配,默认 4)或 n≤order 判 too-few-samples 不计
//   有效——阶数不低于样本数的矩由个别极端值主导,不许
//   冒充分布形状。空 values 直接抛;声明样本数与长度
//   对不上直接抛(剔极端值重算冒充原矩恒挡)。
// - 三定义逐件重算,定义混用恒挡:raw 原点矩
//   (1/n)Σx^k;central 中心矩 (1/n)Σ(x-mean)^k;
//   standardized 标准化矩 central/std^k,std 为总体
//   标准差(除 n)。声称 claimedMoment 给了与所声明
//   定义+阶数重算相对差超 mismatchTolerance 判
//   moment-mismatch——拿原点矩冒充中心矩、拿中心矩
//   冒充标准化矩对不上即点名。重算 null 而声称有值
//   同样 mismatch。阶数 order 须 1..maxOrder(可配,
//   默认 6)整数,越界直接抛。
// - 恒等式不冒充测量:一阶中心矩恒 0、一阶标准化矩恒
//   0、二阶标准化矩恒 1(std>0 时),重算即恒等值;声称
//   值偏离恒等值超容差按 moment-mismatch 点名——恒等
//   式报出别的数说明定义或数据对不上,不算数。
// - 未定义不冒充零:零方差(全等)时 standardized 矩
//   恒 null,判 undefined-moment 不计有效——纹丝不动
//   没有形状可标准化;raw/central 此时仍有定义(中心
//   矩 k≥2 恒 0)照常重算,不判未定义。单样本归
//   too-few 不判未定义。
// - 标准化上限:maxAbsStandardizedMoment 注入才判
//   moment-excess(仅 standardized 定义,|矩| 超限逐件
//   点名;raw/central 量纲随数据尺度,不拿同一上限判),
//   未注入不判定不垫。
// - 尺度分账:mean/std 逐件重算登记,std=0 时
//   coefficientOfVariation=std/|mean| 恒 null(mean=0
//   同样 null);只登记不判定。
// - 独立与方法:calculatorId 与 sourceOwnerId 或
//   collectorId 同体判 self-calculated;须 methodRef。
// - 量覆盖:requiredMetrics 未注入 insufficient-data;
//   有效件 metric 并集缺一逐类点名 metric-gap。
// - 效力:expired 不计有效,过期占比分母零恒 null,超
//   maxExpiredRatio 注入才判 expired-excess;suspended/
//   withdrawn 须依据指针;active 须 reportRef。
// - 摘要须 64 位十六进制,不符 compromised 优先一切。
// - 声明对账 declaredValidTotal/declaredSampleTotal
//   注入逐数对版,未注入恒 null。
// - issuedAt 未来、异源、重复 seriesId、未知
//   metric/kind/status、坏阶数、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceMomentsMetric =
  | 'latency'
  | 'throughput'
  | 'price'
  | 'count'
  | 'ratio'
  | 'score';

export type SourceMomentsKind = 'raw' | 'central' | 'standardized';
export type SourceMomentsStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceMomentsUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceMomentsMetric;
  kind: SourceMomentsKind;
  order: number;
  values: number[];
  declaredSampleCount?: number;
  claimedMoment?: number;
  claimedStatus: SourceMomentsStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceMomentsInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceMomentsUnit[];
  requiredMetrics?: readonly SourceMomentsMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceMomentsConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  maxOrder?: number;
  mismatchTolerance?: number;
  maxAbsStandardizedMoment?: number;
  maxExpiredRatio?: number;
}

export type SourceMomentsVerdict =
  | 'clean'
  | 'compromised'
  | 'insufficient-data'
  | 'self-calculated'
  | 'no-method'
  | 'invalid-report'
  | 'too-few-samples'
  | 'undefined-moment'
  | 'moment-mismatch'
  | 'moment-excess'
  | 'suspended'
  | 'withdrawn'
  | 'metric-gap'
  | 'expired-excess'
  | 'total-mismatch';

export interface SourceMomentsFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceMomentsStats {
  seriesId: string;
  metric: SourceMomentsMetric;
  kind: SourceMomentsKind;
  order: number;
  n: number;
  mean: number;
  std: number;
  moment: number | null;
  coefficientOfVariation: number | null;
  valid: boolean;
}

export interface SourceMomentsReport {
  sourceId: string;
  verdict: SourceMomentsVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  undefinedCount: number;
  mismatchCount: number;
  excessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceMomentsMetric[];
  missingMetrics: SourceMomentsMetric[];
  stats: SourceMomentsStats[];
  findings: SourceMomentsFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredSampleTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const METRICS: readonly string[] = [
  'latency', 'throughput', 'price', 'count', 'ratio', 'score',
];
const KINDS: readonly string[] = ['raw', 'central', 'standardized'];
const DIGEST = /^[0-9a-f]{64}$/;

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}

export function assessSourceMoments(
  input: SourceMomentsInput,
  config: SourceMomentsConfig = {},
): SourceMomentsReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const minSamples = config.minSamples ?? 4;
  const maxOrder = config.maxOrder ?? 6;
  if (
    !(tol >= 0) ||
    !Number.isInteger(minSamples) ||
    minSamples < 1 ||
    !Number.isInteger(maxOrder) ||
    maxOrder < 1
  ) {
    throw new Error('bad config');
  }
  const findings: SourceMomentsFinding[] = [];
  const stats: SourceMomentsStats[] = [];
  const seen = new Set<string>();
  let validCount = 0;
  let sampleTotal = 0;
  let expiredCount = 0;
  let selfCalculatedCount = 0;
  let noMethodCount = 0;
  let invalidCount = 0;
  let tooFewCount = 0;
  let undefinedCount = 0;
  let mismatchCount = 0;
  let excessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceMomentsMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (!KINDS.includes(u.kind)) throw new Error('unknown kind');
    if (!Number.isInteger(u.order) || u.order < 1 || u.order > maxOrder) {
      throw new Error('bad order');
    }
    if (!['active', 'suspended', 'withdrawn'].includes(u.claimedStatus)) {
      throw new Error('unknown status');
    }
    if (!DIGEST.test(u.subjectDigest) || !DIGEST.test(u.observedSubjectDigest)) {
      throw new Error('bad digest');
    }
    if (!Array.isArray(u.values) || u.values.length === 0) {
      throw new Error('empty values');
    }
    for (const v of u.values) {
      if (!Number.isFinite(v)) throw new Error('bad value');
    }
    if (u.claimedMoment !== undefined && !Number.isFinite(u.claimedMoment)) {
      throw new Error('bad claimed moment');
    }
    if (
      u.declaredSampleCount !== undefined &&
      u.declaredSampleCount !== u.values.length
    ) {
      throw new Error('declared sample count mismatch');
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued) || !Number.isFinite(expires)) {
      throw new Error('bad timestamps');
    }
    if (issued > now) throw new Error('issuedAt in future');
    if (expires <= issued) throw new Error('expiresAt <= issuedAt');

    const n = u.values.length;
    sampleTotal += n;
    const mean = u.values.reduce((s, v) => s + v, 0) / n;
    const central =
      u.values.reduce((s, v) => s + (v - mean) ** u.order, 0) / n;
    const m2 = u.values.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
    const std = Math.sqrt(m2);
    let moment: number | null;
    if (u.kind === 'raw') {
      moment = u.values.reduce((s, v) => s + v ** u.order, 0) / n;
    } else if (u.kind === 'central') {
      moment = central;
    } else {
      moment = std === 0 ? null : central / std ** u.order;
    }
    const coefficientOfVariation =
      std === 0 || mean === 0 ? null : std / Math.abs(mean);

    let valid = true;
    const flag = (code: string, detail: string) => {
      findings.push({ seriesId: u.seriesId, code, detail });
      valid = false;
    };

    if (u.subjectDigest !== u.observedSubjectDigest) {
      compromised = true;
      flag('compromised', 'observed digest differs from bound digest');
    }
    if (
      u.calculatorId === input.sourceOwnerId ||
      u.calculatorId === u.collectorId
    ) {
      selfCalculatedCount += 1;
      flag('self-calculated', 'calculator not independent');
    }
    if (!u.methodRef) {
      noMethodCount += 1;
      flag('no-method', 'methodRef missing');
    }
    if (u.claimedStatus === 'active' && !u.reportRef) {
      invalidCount += 1;
      flag('invalid-report', 'active without reportRef');
    }
    if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) {
        invalidCount += 1;
        flag('invalid-report', 'suspended without suspensionRef');
      } else {
        suspendedCount += 1;
        flag('suspended', 'suspended with basis, not valid');
      }
    }
    if (u.claimedStatus === 'withdrawn') {
      if (!u.withdrawalRef) {
        invalidCount += 1;
        flag('invalid-report', 'withdrawn without withdrawalRef');
      } else {
        withdrawnCount += 1;
        flag('withdrawn', 'withdrawn with basis, not valid');
      }
    }
    if (expires <= now) {
      expiredCount += 1;
      flag('expired', 'report expired');
    }
    if (n < minSamples || n <= u.order) {
      tooFewCount += 1;
      flag(
        'too-few-samples',
        `n=${n} order=${u.order} minSamples=${minSamples}`,
      );
    }
    if (n > 1 && moment === null) {
      undefinedCount += 1;
      flag(
        'undefined-moment',
        `${u.kind} moment order ${u.order} undefined (zero std)`,
      );
    }
    if (
      u.claimedMoment !== undefined &&
      (moment === null || relDiff(u.claimedMoment, moment) > tol)
    ) {
      mismatchCount += 1;
      flag(
        'moment-mismatch',
        `claimed ${u.claimedMoment} vs recomputed ${moment} (${u.kind} order ${u.order})`,
      );
    }
    if (
      config.maxAbsStandardizedMoment !== undefined &&
      u.kind === 'standardized' &&
      moment !== null &&
      Math.abs(moment) > config.maxAbsStandardizedMoment
    ) {
      excessCount += 1;
      flag(
        'moment-excess',
        `|standardized moment| ${Math.abs(moment)} over ${config.maxAbsStandardizedMoment}`,
      );
    }

    if (valid) {
      validCount += 1;
      covered.add(u.metric);
    }
    stats.push({
      seriesId: u.seriesId,
      metric: u.metric,
      kind: u.kind,
      order: u.order,
      n,
      mean,
      std,
      moment,
      coefficientOfVariation,
      valid,
    });
  }

  const unitCount = input.units.length;
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const coveredMetrics = [...covered];
  const missingMetrics =
    input.requiredMetrics === undefined
      ? []
      : input.requiredMetrics.filter((m) => !covered.has(m));
  for (const m of missingMetrics) {
    findings.push({ seriesId: '-', code: 'metric-gap', detail: m });
  }
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredSampleTotalMatches =
    input.declaredSampleTotal === undefined
      ? null
      : input.declaredSampleTotal === sampleTotal;
  const insufficient =
    unitCount < (config.minUnits ?? 1) || input.requiredMetrics === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceMomentsVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (undefinedCount > 0) verdict = 'undefined-moment';
  else if (mismatchCount > 0) verdict = 'moment-mismatch';
  else if (excessCount > 0) verdict = 'moment-excess';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingMetrics.length > 0) verdict = 'metric-gap';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (
    declaredValidTotalMatches === false ||
    declaredSampleTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  }

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    sampleTotal,
    expiredCount,
    expiredRatio,
    selfCalculatedCount,
    noMethodCount,
    invalidCount,
    tooFewCount,
    undefinedCount,
    mismatchCount,
    excessCount,
    suspendedCount,
    withdrawnCount,
    coveredMetrics,
    missingMetrics,
    stats,
    findings,
    declaredValidTotalMatches,
    declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceMomentsClean(report: SourceMomentsReport): void {
  if (!report.passed) {
    throw new Error(`source moments not clean: ${report.verdict}`);
  }
}
