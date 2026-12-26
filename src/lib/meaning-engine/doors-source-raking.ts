// 意义引擎源边际拟合口径 · 真接线新功能片 (liudi-new-s2w133-1225, 2026-12-25)
//
// 管"一个源的样本权重经多维边际拟合(raking/IPF)后,各维
// 边际到底对没对上":与加权分工——加权管权重链/修剪/单维
// 校准边际,本片管多维边际同时拟合的收敛本身;与分层/抽样
// 分工——那两片管总体怎么切/样本怎么抽,本片管抽完之后
// 权重被边际拉成什么样,不拿拟合冒充代表性已成立。
// - 边际先行:至少一维边际,每维类目目标份额和须为 1
//   (容忍内),目标份额 0..1;无边际恒 insufficient-data,
//   不垫判定。单位每维类目必填,未知类目/缺类目直接抛——
//   拟合不能把单位塞进不存在的格子。
// - 逐维逐类对版:加权份额与目标份额差超 marginTolerance
//   (可配,默认 1e-6)逐类点名 margin-mismatch,最大偏差
//   如实报;目标>0 但无单位的类目判 empty-cell 恒挡——
//   空格拟合不出来,不许靠别的类目凑平;目标=0 却有正
//   权重单位同样点名。
// - 收敛有账:声称 converged 须带 iterations(正整数)与
//   finalMaxDeviation,且与重算最大偏差对版(容忍内),
//   谎报收敛/偏差对不上逐件点名;iterations 超
//   maxIterations(可配)判 not-converged;未声称收敛不
//   冒充已收敛。边际未注入容忍不垫收敛判定。
// - 权重代价如实报:拟合后 ESS=(Σw)²/Σw²、设计效应、
//   最大/最小正权重比、单件份额;ESS 占比低于下限或
//   权重比超上限(均可配,未注入不判定)判 inefficient/
//   skewed——边际对上但权重被拉爆,有效信息照样虚胖。
//   基础/最终权重缺失逐件 incomplete 不垫 1;零权重逐件
//   zero-weight 恒挡;负权重/非有限数直接抛。拟合调整
//   因子 final/base 逐件可查,超 maxAdjustmentRatio(可配)
//   逐件点名 over-adjusted。
// - 摘要实查:digest 须 64 位十六进制坏形抛;observedDigest
//   不符判 compromised 优先一切逐件点名。rakedAt 未来抛,
//   最新拟合超 staleMs(可配)判 stale。单位低于 minUnits
//   (可配)判 insufficient-data。异源/重复 unitId/缺证据抛。
// - 声明对账:declaredUnitTotal/declaredWeightSum 注入时
//   逐数对版,不等 total-mismatch,未注入恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常但 fetchAllowed/passed 恒 false、断言恒抛。
// - 只判读不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222
//   为指挥官报数未独立核验,不进拟合账冒充实测。

export interface SourceRakingUnit {
  unitId: string;
  sourceId: string;
  baseWeight?: number;
  finalWeight?: number;
  /** 每维类目,如 {region:'east', age:'young'};边际维必填。 */
  categories: Record<string, string>;
  digest: string;
  observedDigest?: string;
  rakedAt: string;
  evidenceRef: string;
}

export interface SourceRakingMargin {
  dimension: string;
  /** 类目 -> 目标份额 0..1;本维和须为 1。 */
  targets: Record<string, number>;
}

export interface SourceRakingInput {
  sourceId: string;
  units: SourceRakingUnit[];
  margins: SourceRakingMargin[];
  claimedConverged?: boolean;
  iterations?: number;
  claimedFinalMaxDeviation?: number;
  declaredUnitTotal?: number;
  declaredWeightSum?: number;
  now: string;
}

export interface SourceRakingConfig {
  marginTolerance?: number;
  deviationTolerance?: number;
  maxIterations?: number;
  maxWeightRatio?: number;
  maxUnitShare?: number;
  minEffectiveRatio?: number;
  maxAdjustmentRatio?: number;
  minUnits?: number;
  staleMs?: number;
}

export type SourceRakingState =
  | 'raked' | 'compromised' | 'margin-mismatch' | 'empty-cell'
  | 'not-converged' | 'inefficient' | 'skewed' | 'over-adjusted'
  | 'incomplete' | 'zero-weight' | 'concentrated' | 'total-mismatch' | 'stale'
  | 'insufficient-data';

export interface SourceRakingCell {
  dimension: string; category: string; targetShare: number;
  weightedShare: number | null; deviation: number | null; unitCount: number;
}

export interface SourceRakingReport {
  sourceId: string; state: SourceRakingState; passed: boolean; fetchAllowed: boolean;
  enabled: boolean; delivered: false; accepted: false; price: null; chainClosed: false;
  unitCount: number; dimensionCount: number; weightSum: number | null;
  maxDeviation: number | null; cells: SourceRakingCell[];
  mismatchedCells: string[]; emptyCells: string[];
  incompleteUnits: string[]; zeroWeightUnits: string[]; overAdjustedUnits: string[];
  compromisedUnits: string[]; concentratedUnits: string[];
  effectiveSampleSize: number | null; designEffect: number | null;
  weightRatio: number | null; converged: boolean | null;
  declaredUnitTotal: number | null; declaredWeightSum: number | null;
  problems: string[];
}

const DIGEST = /^[0-9a-f]{64}$/i;
function bad(msg: string): never { throw new Error(`source-raking: ${msg}`); }
function num(v: unknown, name: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) bad(`${name} 非有限数`);
  return v as number;
}

export function evaluateSourceRaking(
  input: SourceRakingInput, config: SourceRakingConfig = {}, enabled = false,
): SourceRakingReport {
  if (!input?.sourceId) bad('sourceId 必填');
  if (!Array.isArray(input.units) || !Array.isArray(input.margins)) bad('units/margins 须数组');
  const now = Date.parse(input.now); if (!Number.isFinite(now)) bad('now 坏时刻');
  const tol = config.marginTolerance ?? 1e-6;
  const devTol = config.deviationTolerance ?? 1e-6;
  for (const [k, v] of Object.entries(config)) {
    if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v < 0)) bad(`config.${k} 坏值`);
  }
  if (config.maxWeightRatio !== undefined && config.maxWeightRatio < 1) bad('maxWeightRatio 须>=1');
  if (config.maxAdjustmentRatio !== undefined && config.maxAdjustmentRatio < 1) bad('maxAdjustmentRatio 须>=1');
  if (config.minEffectiveRatio !== undefined && config.minEffectiveRatio > 1) bad('minEffectiveRatio 须<=1');
  if (config.maxUnitShare !== undefined && config.maxUnitShare > 1) bad('maxUnitShare 须<=1');

  const dims = new Set<string>();
  for (const m of input.margins) {
    if (!m.dimension || dims.has(m.dimension)) bad(`边际维重复/空 ${m.dimension}`);
    dims.add(m.dimension);
    const entries = Object.entries(m.targets ?? {});
    if (!entries.length) bad(`边际 ${m.dimension} 无类目`);
    let sum = 0;
    for (const [cat, t] of entries) {
      num(t, `target ${m.dimension}:${cat}`);
      if (t < 0 || t > 1) bad(`target ${m.dimension}:${cat} 超 0..1`);
      sum += t;
    }
    if (Math.abs(sum - 1) > Math.max(tol, 1e-9)) bad(`边际 ${m.dimension} 目标和 ${sum} 不为1`);
  }

  const seen = new Set<string>(); const problems: string[] = [];
  const incomplete: string[] = [], zeroW: string[] = [], overAdj: string[] = [],
    compromised: string[] = [], concentrated: string[] = [];
  let weightSum = 0, sqSum = 0, minPos = Infinity, maxPos = 0, latest = -Infinity, usable = 0;

  for (const u of input.units) {
    if (!u.unitId || seen.has(u.unitId)) bad(`unitId 重复/空 ${u.unitId}`);
    seen.add(u.unitId);
    if (u.sourceId !== input.sourceId) bad(`异源混入 ${u.unitId}`);
    if (!u.evidenceRef) bad(`缺证据 ${u.unitId}`);
    if (!DIGEST.test(u.digest ?? '')) bad(`digest 坏形 ${u.unitId}`);
    if (u.observedDigest !== undefined) {
      if (!DIGEST.test(u.observedDigest)) bad(`observedDigest 坏形 ${u.unitId}`);
      if (u.observedDigest.toLowerCase() !== u.digest.toLowerCase()) compromised.push(u.unitId);
    }
    const t = Date.parse(u.rakedAt); if (!Number.isFinite(t)) bad(`rakedAt 坏 ${u.unitId}`);
    if (t > now) bad(`rakedAt 未来 ${u.unitId}`);
    latest = Math.max(latest, t);
    for (const m of input.margins) {
      const cat = u.categories?.[m.dimension];
      if (!cat) bad(`缺类目 ${u.unitId} ${m.dimension}`);
      if (!(cat in m.targets)) bad(`未知类目 ${u.unitId} ${m.dimension}:${cat}`);
    }
    if (u.baseWeight === undefined || u.finalWeight === undefined) { incomplete.push(u.unitId); continue; }
    num(u.baseWeight, 'baseWeight'); num(u.finalWeight, 'finalWeight');
    if (u.baseWeight < 0 || u.finalWeight < 0) bad(`负权重 ${u.unitId}`);
    if (u.finalWeight === 0 || u.baseWeight === 0) { zeroW.push(u.unitId); continue; }
    usable++; weightSum += u.finalWeight; sqSum += u.finalWeight ** 2;
    minPos = Math.min(minPos, u.finalWeight); maxPos = Math.max(maxPos, u.finalWeight);
    const adj = u.finalWeight / u.baseWeight;
    const adjRatio = Math.max(adj, 1 / adj);
    if (config.maxAdjustmentRatio !== undefined && adjRatio > config.maxAdjustmentRatio) overAdj.push(u.unitId);
  }
  if (config.maxUnitShare !== undefined && weightSum > 0) {
    for (const u of input.units) {
      if (u.finalWeight !== undefined && u.finalWeight / weightSum > config.maxUnitShare) concentrated.push(u.unitId);
    }
  }

  const cells: SourceRakingCell[] = []; const mismatched: string[] = [], empty: string[] = [];
  let maxDev: number | null = null;
  for (const m of input.margins) {
    for (const [cat, target] of Object.entries(m.targets)) {
      const members = input.units.filter(u => u.categories?.[m.dimension] === cat
        && u.finalWeight !== undefined && u.finalWeight > 0 && u.baseWeight !== undefined && u.baseWeight > 0);
      const share = weightSum > 0 ? members.reduce((s, u) => s + (u.finalWeight ?? 0), 0) / weightSum : null;
      const dev = share === null ? null : Math.abs(share - target);
      if (dev !== null) maxDev = Math.max(maxDev ?? 0, dev);
      cells.push({ dimension: m.dimension, category: cat, targetShare: target, weightedShare: share, deviation: dev, unitCount: members.length });
      if (target > 0 && members.length === 0) empty.push(`${m.dimension}:${cat}`);
      else if (dev !== null && dev > tol) mismatched.push(`${m.dimension}:${cat}`);
    }
  }

  let converged: boolean | null = null;
  if (input.claimedConverged !== undefined) {
    if (input.claimedConverged) {
      if (!Number.isInteger(input.iterations) || (input.iterations ?? 0) < 1) problems.push('声称收敛缺 iterations');
      if (input.claimedFinalMaxDeviation === undefined) problems.push('声称收敛缺 claimedFinalMaxDeviation');
      else if (maxDev !== null && Math.abs(input.claimedFinalMaxDeviation - maxDev) > devTol) problems.push('声称偏差与重算不符');
      if (maxDev !== null && maxDev > tol) problems.push('声称收敛但边际偏差超容忍');
      if (config.maxIterations !== undefined && (input.iterations ?? 0) > config.maxIterations) problems.push('迭代超上限');
      converged = problems.length === 0;
    } else converged = false;
  } else if (maxDev !== null) converged = maxDev <= tol && empty.length === 0;

  const ess = sqSum > 0 ? weightSum ** 2 / sqSum : null;
  const deff = ess && usable > 0 ? usable / ess : null;
  const ratio = usable > 0 && minPos !== Infinity ? maxPos / minPos : null;

  let totalMismatch = false;
  if (input.declaredUnitTotal !== undefined && input.declaredUnitTotal !== input.units.length) totalMismatch = true;
  if (input.declaredWeightSum !== undefined && Math.abs(input.declaredWeightSum - weightSum) > Math.max(devTol, Math.abs(weightSum) * devTol)) totalMismatch = true;

  let state: SourceRakingState = 'raked';
  if (compromised.length) state = 'compromised';
  else if (!input.margins.length || !input.units.length || (config.minUnits !== undefined && input.units.length < config.minUnits)) state = 'insufficient-data';
  else if (incomplete.length) state = 'incomplete';
  else if (zeroW.length) state = 'zero-weight';
  else if (empty.length) state = 'empty-cell';
  else if (mismatched.length) state = 'margin-mismatch';
  else if (converged === false || problems.length) state = 'not-converged';
  else if (overAdj.length) state = 'over-adjusted';
  else if (config.maxWeightRatio !== undefined && ratio !== null && ratio > config.maxWeightRatio) state = 'skewed';
  else if (concentrated.length) state = 'concentrated';
  else if (config.minEffectiveRatio !== undefined && ess !== null && usable > 0 && ess / usable < config.minEffectiveRatio) state = 'inefficient';
  else if (totalMismatch) state = 'total-mismatch';
  else if (config.staleMs !== undefined && latest !== -Infinity && now - latest > config.staleMs) state = 'stale';

  const passed = enabled && state === 'raked';
  return {
    sourceId: input.sourceId, state, passed, fetchAllowed: passed, enabled,
    delivered: false, accepted: false, price: null, chainClosed: false,
    unitCount: input.units.length, dimensionCount: input.margins.length,
    weightSum: usable ? weightSum : null, maxDeviation: maxDev, cells,
    mismatchedCells: mismatched, emptyCells: empty, incompleteUnits: incomplete,
    zeroWeightUnits: zeroW, overAdjustedUnits: overAdj, compromisedUnits: compromised,
    concentratedUnits: concentrated, effectiveSampleSize: ess, designEffect: deff,
    weightRatio: ratio, converged,
    declaredUnitTotal: input.declaredUnitTotal ?? null,
    declaredWeightSum: input.declaredWeightSum ?? null, problems,
  };
}

export function assertSourceRakingPassed(report: SourceRakingReport): void {
  if (!report.passed) bad(`未通过 state=${report.state} enabled=${report.enabled}`);
}
