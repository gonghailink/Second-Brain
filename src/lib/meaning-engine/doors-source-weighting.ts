// 意义引擎源加权口径 · 真接线新功能片 (liudi-new-s2w131-1225, 2026-12-25)
//
// 管"一个源的样本权重是怎么来的、加权后还剩多少有效信息":
// 与抽样分工——抽样管样本怎么抽/入选概率/应答替补,本片管
// 权重链本身(基础权重×无应答调整×校准调整=最终权重)、
// 归一化、修剪、校准边际对版与有效样本量;与分层/分段
// 分工——那两片管总体怎么切,本片管切完之后每件权重对不对;
// 与排名/选择分工——那两片管源与源谁排前面选谁,本片管
// 单源内部单位权重,不拿权重冒充源质量排名。
// - 权重链逐件对版:finalWeight 须等于 baseWeight ×
//   nonresponseFactor(默认1) × calibrationFactor(默认1),
//   相对误差超 factorTolerance(可配,默认1e-6)逐件点名
//   factor-mismatch——最终权重不能凭空变出来。基础/最终
//   权重缺失逐件点名 incomplete,不垫 1 冒充等权;负权重/
//   非有限数直接抛;零权重逐件点名 zero-weight 恒挡——
//   零权重等于悄悄删单位,不许静默丢弃。
// - 归一化对账:权重和如实报;targetWeightSum 注入时
//   (总体量或样本量)相对偏差超 normalizationTolerance
//   (可配,默认1e-6)判 unnormalized,未注入恒 null 不垫
//   判定。平均权重/中位权重如实报,空批恒 null。
// - 有效样本量:ESS=(Σw)²/Σw²,设计效应 deff=n/ESS,
//   变异系数 CV 如实报——权重越悬殊,名义样本量越虚胖。
//   ESS 占比低于 minEffectiveRatio(可配)或 deff 超
//   maxDesignEffect(可配)判 inefficient,未注入不判定。
// - 悬殊与集中:最大/最小(正权重)比超 maxWeightRatio
//   (可配)判 skewed;单件权重份额超 maxUnitShare(可配)
//   逐件点名 concentrated——一件单位绑架全源结论恒挡。
// - 修剪有账:weightCap/weightFloor 注入时,超帽/低于地板
//   的单位逐件点名;声称 trimmed 须带 trimRef 指针,无
//   指针的修剪直接抛——修剪是人为改权重,必须留痕。
//   修剪占比超 maxTrimmedRatio(可配)判 over-trimmed。
// - 校准边际对版:calibrationMargins 注入时,每组加权
//   份额与目标份额差超 marginTolerance(可配,默认1e-6)
//   逐组点名 margin-mismatch;组内无单位/目标份额和不
//   为1(容忍内)直接抛,不拿假边际冒充校准完成。
// - 摘要实查:每件 digest 须 64 位十六进制,坏形直接抛;
//   observedDigest 注入且不符判 compromised 优先一切,
//   逐件点名,无整治计划不许 passed。
// - 新鲜度:weightedAt 未来时刻直接抛;最新加权距 now
//   超 staleMs(可配)判 stale——权重账再齐,太旧不冒充
//   现况。单位数低于 minUnits(可配)判 insufficient-data。
// - 证据必填防混账:每件须 unitId+sourceId+evidenceRef,
//   异源混入/重复 unitId 直接抛。声明单位数/权重和注入
//   时逐数对版,不等点名 total-mismatch,未注入恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常(ESS/份额/边际照常点名)但 fetchAllowed 恒
//   false、passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读加权不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进加权账
//   冒充实测。

export interface SourceWeightedUnit {
  unitId: string;
  sourceId: string;
  /** 基础权重(设计权重);缺失逐件点名,不垫 1。 */
  baseWeight?: number;
  /** 无应答调整因子,默认 1;须 >0。 */
  nonresponseFactor?: number;
  /** 校准调整因子,默认 1;须 >0。 */
  calibrationFactor?: number;
  /** 最终权重;缺失逐件点名。 */
  finalWeight?: number;
  /** 校准组标识;校准边际注入时必填。 */
  calibrationGroup?: string;
  /** 是否经修剪;true 须带 trimRef。 */
  trimmed?: boolean;
  trimRef?: string;
  digest: string;
  observedDigest?: string;
  weightedAt: string;
  evidenceRef: string;
}

export interface SourceCalibrationMargin {
  group: string;
  /** 目标份额 0..1;全部边际份额和须为 1(容忍内)。 */
  targetShare: number;
}

export interface SourceWeightingInput {
  sourceId: string;
  units: SourceWeightedUnit[];
  /** 归一化目标权重和(总体量或样本量);未注入不判定。 */
  targetWeightSum?: number;
  calibrationMargins?: SourceCalibrationMargin[];
  declaredUnitTotal?: number;
  declaredWeightSum?: number;
  now: string;
}

export interface SourceWeightingConfig {
  /** 权重链相对误差容忍,可配 >=0;默认 1e-6。 */
  factorTolerance?: number;
  /** 归一化相对偏差容忍,可配 >=0;默认 1e-6。 */
  normalizationTolerance?: number;
  /** 校准边际份额差容忍,可配 >=0;默认 1e-6。 */
  marginTolerance?: number;
  /** 最大/最小正权重比上限,可配 >=1;未注入不判定 skewed。 */
  maxWeightRatio?: number;
  /** 单件权重份额上限 0..1,可配;未注入不判定 concentrated。 */
  maxUnitShare?: number;
  /** ESS 占名义样本量下限 0..1,可配;未注入不判定。 */
  minEffectiveRatio?: number;
  /** 设计效应上限,可配 >=1;未注入不判定。 */
  maxDesignEffect?: number;
  /** 权重帽,可配 >0;注入时超帽逐件点名。 */
  weightCap?: number;
  /** 权重地板,可配 >0;注入时低于地板逐件点名。 */
  weightFloor?: number;
  /** 修剪占比上限 0..1,可配;未注入不判定 over-trimmed。 */
  maxTrimmedRatio?: number;
  /** 单位数下限,可配非负整数;未注入不判定 insufficient-data。 */
  minUnits?: number;
  /** 最新加权陈旧线毫秒,可配正整数;未注入不判定 stale。 */
  staleMs?: number;
}

export type SourceWeightingState =
  | 'weighted'
  | 'compromised'
  | 'insufficient-data'
  | 'stale'
  | 'incomplete'
  | 'zero-weight'
  | 'factor-mismatch'
  | 'unnormalized'
  | 'margin-mismatch'
  | 'skewed'
  | 'concentrated'
  | 'over-trimmed'
  | 'inefficient'
  | 'total-mismatch';

export interface SourceWeightingReport {
  sourceId: string;
  state: SourceWeightingState;
  unitCount: number;
  weightSum: number;
  meanWeight: number | null;
  medianWeight: number | null;
  minWeight: number | null;
  maxWeight: number | null;
  weightRatio: number | null;
  effectiveSampleSize: number | null;
  effectiveRatio: number | null;
  designEffect: number | null;
  coefficientOfVariation: number | null;
  maxUnitShareObserved: number | null;
  trimmedCount: number;
  trimmedRatio: number | null;
  normalizationDeviation: number | null;
  missingWeightUnits: string[];
  zeroWeightUnits: string[];
  factorMismatchUnits: string[];
  concentratedUnits: string[];
  overCapUnits: string[];
  underFloorUnits: string[];
  marginMismatchGroups: string[];
  compromisedUnits: string[];
  totalMismatch: boolean | null;
  passed: boolean;
  fetchAllowed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;

function reqStr(v: unknown, name: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`${name} 必填`);
  return v;
}
function posFinite(v: number, name: string): number {
  if (!Number.isFinite(v) || v <= 0) throw new Error(`${name} 须为正有限数`);
  return v;
}
function nonNegFinite(v: number, name: string): number {
  if (!Number.isFinite(v) || v < 0) throw new Error(`${name} 须为非负有限数`);
  return v;
}
function ratio01(v: number, name: string): number {
  if (!Number.isFinite(v) || v < 0 || v > 1) throw new Error(`${name} 须在 0..1`);
  return v;
}
function parseTime(v: string, name: string): number {
  const t = Date.parse(reqStr(v, name));
  if (Number.isNaN(t)) throw new Error(`${name} 时刻不合法`);
  return t;
}

export function evaluateSourceWeighting(
  input: SourceWeightingInput,
  config: SourceWeightingConfig = {},
  enabled = false,
): SourceWeightingReport {
  const sourceId = reqStr(input.sourceId, 'sourceId');
  const now = parseTime(input.now, 'now');
  if (!Array.isArray(input.units)) throw new Error('units 须为数组');

  const factorTol = config.factorTolerance ?? 1e-6;
  const normTol = config.normalizationTolerance ?? 1e-6;
  const marginTol = config.marginTolerance ?? 1e-6;
  nonNegFinite(factorTol, 'factorTolerance');
  nonNegFinite(normTol, 'normalizationTolerance');
  nonNegFinite(marginTol, 'marginTolerance');
  if (config.maxWeightRatio !== undefined && config.maxWeightRatio < 1)
    throw new Error('maxWeightRatio 须 >=1');
  if (config.maxDesignEffect !== undefined && config.maxDesignEffect < 1)
    throw new Error('maxDesignEffect 须 >=1');
  if (config.maxUnitShare !== undefined) ratio01(config.maxUnitShare, 'maxUnitShare');
  if (config.minEffectiveRatio !== undefined)
    ratio01(config.minEffectiveRatio, 'minEffectiveRatio');
  if (config.maxTrimmedRatio !== undefined)
    ratio01(config.maxTrimmedRatio, 'maxTrimmedRatio');
  if (config.weightCap !== undefined) posFinite(config.weightCap, 'weightCap');
  if (config.weightFloor !== undefined) posFinite(config.weightFloor, 'weightFloor');
  if (
    config.weightCap !== undefined &&
    config.weightFloor !== undefined &&
    config.weightFloor > config.weightCap
  )
    throw new Error('weightFloor 不得大于 weightCap');
  if (
    config.minUnits !== undefined &&
    (!Number.isInteger(config.minUnits) || config.minUnits < 0)
  )
    throw new Error('minUnits 须为非负整数');
  if (
    config.staleMs !== undefined &&
    (!Number.isInteger(config.staleMs) || config.staleMs <= 0)
  )
    throw new Error('staleMs 须为正整数');
  if (input.targetWeightSum !== undefined)
    posFinite(input.targetWeightSum, 'targetWeightSum');
  if (input.declaredUnitTotal !== undefined &&
    (!Number.isInteger(input.declaredUnitTotal) || input.declaredUnitTotal < 0))
    throw new Error('declaredUnitTotal 须为非负整数');
  if (input.declaredWeightSum !== undefined)
    nonNegFinite(input.declaredWeightSum, 'declaredWeightSum');

  const seen = new Set<string>();
  const missing: string[] = [];
  const zero: string[] = [];
  const factorMismatch: string[] = [];
  const compromised: string[] = [];
  const overCap: string[] = [];
  const underFloor: string[] = [];
  const weights: number[] = [];
  const groupSums = new Map<string, number>();
  let trimmedCount = 0;
  let latest = -Infinity;

  for (const u of input.units) {
    const unitId = reqStr(u.unitId, 'unitId');
    if (seen.has(unitId)) throw new Error(`unitId 重复: ${unitId}`);
    seen.add(unitId);
    if (reqStr(u.sourceId, 'unit.sourceId') !== sourceId)
      throw new Error(`异源混入: ${unitId}`);
    reqStr(u.evidenceRef, 'evidenceRef');
    if (!DIGEST_RE.test(u.digest ?? '')) throw new Error(`digest 坏形: ${unitId}`);
    if (u.observedDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedDigest))
        throw new Error(`observedDigest 坏形: ${unitId}`);
      if (u.observedDigest !== u.digest) compromised.push(unitId);
    }
    const t = parseTime(u.weightedAt, 'weightedAt');
    if (t > now) throw new Error(`weightedAt 未来时刻: ${unitId}`);
    latest = Math.max(latest, t);
    if (u.trimmed) {
      reqStr(u.trimRef, 'trimRef');
      trimmedCount += 1;
    }
    if (u.nonresponseFactor !== undefined)
      posFinite(u.nonresponseFactor, 'nonresponseFactor');
    if (u.calibrationFactor !== undefined)
      posFinite(u.calibrationFactor, 'calibrationFactor');
    if (u.baseWeight !== undefined) nonNegFinite(u.baseWeight, 'baseWeight');
    if (u.finalWeight !== undefined) nonNegFinite(u.finalWeight, 'finalWeight');
    if (u.baseWeight === undefined || u.finalWeight === undefined) {
      missing.push(unitId);
      continue;
    }
    if (u.baseWeight === 0 || u.finalWeight === 0) zero.push(unitId);
    const expected =
      u.baseWeight * (u.nonresponseFactor ?? 1) * (u.calibrationFactor ?? 1);
    const denom = Math.max(expected, u.finalWeight, Number.EPSILON);
    if (Math.abs(expected - u.finalWeight) / denom > factorTol)
      factorMismatch.push(unitId);
    weights.push(u.finalWeight);
    if (config.weightCap !== undefined && u.finalWeight > config.weightCap)
      overCap.push(unitId);
    if (config.weightFloor !== undefined && u.finalWeight < config.weightFloor)
      underFloor.push(unitId);
    if (u.calibrationGroup !== undefined) {
      const g = reqStr(u.calibrationGroup, 'calibrationGroup');
      groupSums.set(g, (groupSums.get(g) ?? 0) + u.finalWeight);
    }
  }

  const n = input.units.length;
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const sorted = [...weights].sort((a, b) => a - b);
  const mean = weights.length ? weightSum / weights.length : null;
  const median = weights.length
    ? weights.length % 2
      ? sorted[(weights.length - 1) / 2]
      : (sorted[weights.length / 2 - 1] + sorted[weights.length / 2]) / 2
    : null;
  const positives = weights.filter((w) => w > 0);
  const minW = positives.length ? Math.min(...positives) : null;
  const maxW = weights.length ? Math.max(...weights) : null;
  const weightRatio = minW !== null && maxW !== null ? maxW / minW : null;
  const sumSq = weights.reduce((a, w) => a + w * w, 0);
  const ess = sumSq > 0 ? (weightSum * weightSum) / sumSq : null;
  const effectiveRatio = ess !== null && n > 0 ? ess / n : null;
  const designEffect = ess !== null && ess > 0 ? n / ess : null;
  const variance =
    mean !== null && weights.length
      ? weights.reduce((a, w) => a + (w - mean) ** 2, 0) / weights.length
      : null;
  const cv = variance !== null && mean !== null && mean > 0 ? Math.sqrt(variance) / mean : null;
  const maxShare = maxW !== null && weightSum > 0 ? maxW / weightSum : null;
  const concentrated =
    config.maxUnitShare !== undefined && weightSum > 0
      ? input.units
          .filter(
            (u) =>
              u.finalWeight !== undefined &&
              u.finalWeight / weightSum > (config.maxUnitShare as number),
          )
          .map((u) => u.unitId)
      : [];
  const trimmedRatio = n > 0 ? trimmedCount / n : null;
  const normDeviation =
    input.targetWeightSum !== undefined
      ? Math.abs(weightSum - input.targetWeightSum) / input.targetWeightSum
      : null;

  const marginMismatch: string[] = [];
  if (input.calibrationMargins !== undefined) {
    if (!Array.isArray(input.calibrationMargins) || input.calibrationMargins.length === 0)
      throw new Error('calibrationMargins 须为非空数组');
    const groups = new Set<string>();
    let shareSum = 0;
    for (const m of input.calibrationMargins) {
      const g = reqStr(m.group, 'margin.group');
      if (groups.has(g)) throw new Error(`校准组重复: ${g}`);
      groups.add(g);
      ratio01(m.targetShare, 'targetShare');
      shareSum += m.targetShare;
      if (!groupSums.has(g)) throw new Error(`校准组无单位: ${g}`);
      const observed = weightSum > 0 ? (groupSums.get(g) as number) / weightSum : 0;
      if (Math.abs(observed - m.targetShare) > marginTol) marginMismatch.push(g);
    }
    if (Math.abs(shareSum - 1) > marginTol)
      throw new Error('校准边际目标份额和须为 1');
    for (const u of input.units)
      if (u.calibrationGroup === undefined)
        throw new Error(`校准边际注入时 calibrationGroup 必填: ${u.unitId}`);
  }

  let totalMismatch: boolean | null = null;
  if (input.declaredUnitTotal !== undefined || input.declaredWeightSum !== undefined) {
    totalMismatch =
      (input.declaredUnitTotal !== undefined && input.declaredUnitTotal !== n) ||
      (input.declaredWeightSum !== undefined &&
        Math.abs(input.declaredWeightSum - weightSum) >
          Math.max(1e-9, Math.abs(weightSum) * 1e-9));
  }

  const stale =
    config.staleMs !== undefined && latest !== -Infinity && now - latest > config.staleMs;
  const insufficient =
    n === 0 || (config.minUnits !== undefined && n < config.minUnits);
  const skewed =
    config.maxWeightRatio !== undefined &&
    weightRatio !== null &&
    weightRatio > config.maxWeightRatio;
  const overTrimmed =
    config.maxTrimmedRatio !== undefined &&
    trimmedRatio !== null &&
    trimmedRatio > config.maxTrimmedRatio;
  const inefficient =
    (config.minEffectiveRatio !== undefined &&
      effectiveRatio !== null &&
      effectiveRatio < config.minEffectiveRatio) ||
    (config.maxDesignEffect !== undefined &&
      designEffect !== null &&
      designEffect > config.maxDesignEffect);

  let state: SourceWeightingState = 'weighted';
  if (compromised.length) state = 'compromised';
  else if (insufficient) state = 'insufficient-data';
  else if (stale) state = 'stale';
  else if (missing.length) state = 'incomplete';
  else if (zero.length) state = 'zero-weight';
  else if (factorMismatch.length) state = 'factor-mismatch';
  else if (normDeviation !== null && normDeviation > normTol) state = 'unnormalized';
  else if (marginMismatch.length) state = 'margin-mismatch';
  else if (skewed) state = 'skewed';
  else if (concentrated.length) state = 'concentrated';
  else if (overTrimmed) state = 'over-trimmed';
  else if (inefficient) state = 'inefficient';
  else if (totalMismatch) state = 'total-mismatch';

  const clean =
    state === 'weighted' && overCap.length === 0 && underFloor.length === 0;
  return {
    sourceId,
    state,
    unitCount: n,
    weightSum,
    meanWeight: mean,
    medianWeight: median,
    minWeight: minW,
    maxWeight: maxW,
    weightRatio,
    effectiveSampleSize: ess,
    effectiveRatio,
    designEffect,
    coefficientOfVariation: cv,
    maxUnitShareObserved: maxShare,
    trimmedCount,
    trimmedRatio,
    normalizationDeviation: normDeviation,
    missingWeightUnits: missing,
    zeroWeightUnits: zero,
    factorMismatchUnits: factorMismatch,
    concentratedUnits: concentrated,
    overCapUnits: overCap,
    underFloorUnits: underFloor,
    marginMismatchGroups: marginMismatch,
    compromisedUnits: compromised,
    totalMismatch,
    passed: enabled && clean,
    fetchAllowed: enabled && clean,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceWeightingPassed(report: SourceWeightingReport): void {
  if (!report.passed)
    throw new Error(`源加权未通过: ${report.sourceId} state=${report.state}`);
}

export interface SourceWeightingBatchSummary {
  total: number;
  weighted: number;
  blocked: number;
  byState: Partial<Record<SourceWeightingState, number>>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSourceWeighting(
  reports: SourceWeightingReport[],
): SourceWeightingBatchSummary {
  const byState: Partial<Record<SourceWeightingState, number>> = {};
  let weighted = 0;
  for (const r of reports) {
    byState[r.state] = (byState[r.state] ?? 0) + 1;
    if (r.state === 'weighted') weighted += 1;
  }
  return {
    total: reports.length,
    weighted,
    blocked: reports.length - weighted,
    byState,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
