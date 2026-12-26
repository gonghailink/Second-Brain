// 意义引擎源修剪口径 · 真接线新功能片 (liudi-new-s2w135-1225, 2026-12-25)
//
// 管"一个源的极端权重修剪本身凭什么成立、剪掉了多少、
// 剪完估计漂了多少":与加权分工——加权管权重链与单件
// 超帽/低于地板点名,本片管修剪动作本身(帽/地板从哪来、
// 每件剪没剪对、剪掉的质量去哪了);与边际拟合分工——
// 那片管多维边际收敛,本片管单维极端值处置;与插补
// 分工——插补管缺失怎么填,本片管已有极端权重怎么压,
// 不拿修剪冒充删数据、更不拿剪后平滑冒充真代表性。
// - 方法先行:method 只认 winsorize(压到帽/地板,单位
//   不删)/drop(极端单位整件剔除,权重归零须明标)/
//   redistribute(压掉的质量按比例摊回未剪单位,总量
//   守恒),unknown 直接抛。帽 cap 与地板 floor 至少
//   注入其一,都没注入判 insufficient-data 不垫判定——
//   没帽没地板的"修剪"是凭感觉改数。capBasis 登记帽
//   的来历(quantile/median-multiple/absolute),声称
//   quantile/median-multiple 须带 basisRef 指针,无指针
//   直接抛:帽不能拍脑袋定。
// - 逐件动作对版:action 只认 kept/capped/floored/
//   dropped。capped 须 before>cap 且 after=cap(容忍内);
//   floored 须 before<floor 且 after=floor;kept 须
//   after=before 且 before 在 [floor,cap] 内;dropped
//   须 after=0 且 method=drop——winsorize/redistribute
//   里出现 dropped 逐件点名 action-mismatch,压帽不许
//   偷偷删单位。反过来 before 超帽却报 kept 同样点名。
//   非 kept 动作须带 trimRef 留痕,无指针直接抛。
// - 质量账:剪掉质量 removedMass=Σmax(before-after,0)
//   (dropped 计全额),地板抬升 addedMass=Σmax(after-
//   before,0),占比以修剪前总质量为分母如实报,分母
//   零恒 null。redistribute 须总量守恒(after 总和=
//   before 总和,容忍内),winsorize/drop 须 after 总和
//   =before-removed+added 逐数对版,不等判
//   mass-imbalance——剪掉的质量不能凭空消失或多出来。
//   修剪件数占比超 maxTrimmedRatio(可配)判
//   over-trimmed,剪掉质量占比超 maxMassRemovedRatio
//   (可配)判 mass-removed-excess,未注入不判定。
// - 代价如实报:修剪前后 ESS=(Σw)²/Σw² 与权重比
//   (最大/最小正权重)分开报,ESS 增益比按有效占比
//   (ESS/在册单位数,drop 后分母只算保留单位)前后
//   相除——drop 整件剔除绝对 ESS 必降,不拿绝对值
//   误判;分母零恒 null。剪后有效占比反而更差判
//   inefficient
//   (修剪的本意是换有效样本,越剪越虚胖恒挡)。估计
//   漂移:estimateBefore/estimateAfter 双注入时相对
//   漂移=|after-before|/|before|(before 为零恒 null
//   不垫),超 maxEstimateShift(可配)判 estimate-shift
//   ——剪到结论都变了,必须点名不许静默;未注入恒 null。
// - 迭代有账:声称 iterated 须带 iterations 与
//   claimedFinalDeviation 且与重算最大动作偏差对版,
//   谎报逐件点名;iterations 超 maxIterations(可配)
//   判 not-converged,未声称不冒充已收敛。
// - 摘要实查:每件 digest 须 64 位十六进制,坏形直接
//   抛;observedDigest 注入且不符判 compromised 优先
//   一切。trimmedAt 未来时刻直接抛;最新修剪距 now 超
//   staleMs(可配)判 stale。单位数低于 minUnits(可配)
//   或空批判 insufficient-data。异源混入/重复 unitId/
//   负权重/非有限数直接抛;before 为零逐件点名
//   zero-weight 恒挡——零权重单位混进修剪账等于静默
//   删单位。after 缺失逐件点名 incomplete 不垫。
//   声明单位数/剪后总质量注入时逐数对版,不等点名
//   total-mismatch,未注入恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常(质量账/ESS/漂移照常点名)但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读修剪不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进修剪账冒充实测。

export type SourceTrimMethod = 'winsorize' | 'drop' | 'redistribute';
export type SourceTrimAction = 'kept' | 'capped' | 'floored' | 'dropped';
export type SourceTrimCapBasis = 'quantile' | 'median-multiple' | 'absolute';

export interface SourceTrimmedUnit {
  unitId: string;
  sourceId: string;
  /** 修剪前权重;须 >0,零逐件点名。 */
  weightBefore: number;
  /** 修剪后权重;缺失逐件点名 incomplete,dropped 须为 0。 */
  weightAfter?: number;
  action: SourceTrimAction;
  /** 非 kept 动作必填留痕指针。 */
  trimRef?: string;
  digest: string;
  observedDigest?: string;
  trimmedAt: string;
  evidenceRef: string;
}

export interface SourceTrimmingInput {
  sourceId: string;
  units: SourceTrimmedUnit[];
  method: SourceTrimMethod;
  /** 权重帽;与 floor 至少注入其一。 */
  cap?: number;
  /** 权重地板;与 cap 至少注入其一。 */
  floor?: number;
  capBasis?: SourceTrimCapBasis;
  /** quantile/median-multiple 定帽依据指针。 */
  basisRef?: string;
  /** 修剪前后关键估计;双注入才算漂移。 */
  estimateBefore?: number;
  estimateAfter?: number;
  /** 声称迭代修剪到收敛时必填。 */
  iterated?: boolean;
  iterations?: number;
  claimedFinalDeviation?: number;
  declaredUnitTotal?: number;
  declaredAfterMass?: number;
  now: string;
}

export interface SourceTrimmingConfig {
  /** 动作/质量对版相对容忍,可配 >=0;默认 1e-6。 */
  tolerance?: number;
  /** 修剪件数占比上限 0..1,可配;未注入不判定 over-trimmed。 */
  maxTrimmedRatio?: number;
  /** 剪掉质量占比上限 0..1,可配;未注入不判定。 */
  maxMassRemovedRatio?: number;
  /** 估计相对漂移上限 >=0,可配;未注入不判定 estimate-shift。 */
  maxEstimateShift?: number;
  /** 迭代次数上限,可配正整数;未注入不判定 not-converged。 */
  maxIterations?: number;
  /** 单位数下限,可配非负整数;未注入不判定 insufficient-data。 */
  minUnits?: number;
  /** 最新修剪陈旧线毫秒,可配正整数;未注入不判定 stale。 */
  staleMs?: number;
}

export type SourceTrimmingState =
  | 'trimmed'
  | 'compromised'
  | 'insufficient-data'
  | 'stale'
  | 'incomplete'
  | 'zero-weight'
  | 'action-mismatch'
  | 'mass-imbalance'
  | 'over-trimmed'
  | 'mass-removed-excess'
  | 'estimate-shift'
  | 'not-converged'
  | 'inefficient'
  | 'total-mismatch';

export interface SourceTrimmingReport {
  sourceId: string;
  state: SourceTrimmingState;
  method: SourceTrimMethod;
  unitCount: number;
  keptCount: number;
  cappedCount: number;
  flooredCount: number;
  droppedCount: number;
  trimmedRatio: number | null;
  massBefore: number;
  massAfter: number;
  removedMass: number;
  addedMass: number;
  removedMassRatio: number | null;
  essBefore: number | null;
  essAfter: number | null;
  essGainRatio: number | null;
  weightRatioBefore: number | null;
  weightRatioAfter: number | null;
  estimateShift: number | null;
  maxActionDeviation: number | null;
  incompleteUnits: string[];
  zeroWeightUnits: string[];
  actionMismatchUnits: string[];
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
const METHODS: SourceTrimMethod[] = ['winsorize', 'drop', 'redistribute'];
const ACTIONS: SourceTrimAction[] = ['kept', 'capped', 'floored', 'dropped'];
const BASES: SourceTrimCapBasis[] = ['quantile', 'median-multiple', 'absolute'];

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
function essOf(weights: number[]): number | null {
  const sum = weights.reduce((a, b) => a + b, 0);
  const sumSq = weights.reduce((a, w) => a + w * w, 0);
  return sumSq > 0 ? (sum * sum) / sumSq : null;
}
function ratioOf(weights: number[]): number | null {
  const pos = weights.filter((w) => w > 0);
  return pos.length ? Math.max(...pos) / Math.min(...pos) : null;
}

export function evaluateSourceTrimming(
  input: SourceTrimmingInput,
  config: SourceTrimmingConfig = {},
  enabled = false,
): SourceTrimmingReport {
  const sourceId = reqStr(input.sourceId, 'sourceId');
  const now = parseTime(input.now, 'now');
  if (!Array.isArray(input.units)) throw new Error('units 须为数组');
  if (!METHODS.includes(input.method)) throw new Error(`method 未知: ${input.method}`);
  if (input.cap !== undefined) posFinite(input.cap, 'cap');
  if (input.floor !== undefined) posFinite(input.floor, 'floor');
  if (input.cap !== undefined && input.floor !== undefined && input.floor > input.cap)
    throw new Error('floor 不得大于 cap');
  if (input.capBasis !== undefined) {
    if (!BASES.includes(input.capBasis)) throw new Error(`capBasis 未知: ${input.capBasis}`);
    if (input.capBasis !== 'absolute') reqStr(input.basisRef, 'basisRef');
  }
  if (input.estimateBefore !== undefined && !Number.isFinite(input.estimateBefore))
    throw new Error('estimateBefore 须为有限数');
  if (input.estimateAfter !== undefined && !Number.isFinite(input.estimateAfter))
    throw new Error('estimateAfter 须为有限数');
  if (input.iterated) {
    if (!Number.isInteger(input.iterations) || (input.iterations as number) < 1)
      throw new Error('iterated 时 iterations 须为正整数');
    nonNegFinite(input.claimedFinalDeviation as number, 'claimedFinalDeviation');
  }
  if (input.declaredUnitTotal !== undefined &&
    (!Number.isInteger(input.declaredUnitTotal) || input.declaredUnitTotal < 0))
    throw new Error('declaredUnitTotal 须为非负整数');
  if (input.declaredAfterMass !== undefined)
    nonNegFinite(input.declaredAfterMass, 'declaredAfterMass');

  const tol = config.tolerance ?? 1e-6;
  nonNegFinite(tol, 'tolerance');
  if (config.maxTrimmedRatio !== undefined)
    ratio01(config.maxTrimmedRatio, 'maxTrimmedRatio');
  if (config.maxMassRemovedRatio !== undefined)
    ratio01(config.maxMassRemovedRatio, 'maxMassRemovedRatio');
  if (config.maxEstimateShift !== undefined)
    nonNegFinite(config.maxEstimateShift, 'maxEstimateShift');
  if (config.maxIterations !== undefined &&
    (!Number.isInteger(config.maxIterations) || config.maxIterations < 1))
    throw new Error('maxIterations 须为正整数');
  if (config.minUnits !== undefined &&
    (!Number.isInteger(config.minUnits) || config.minUnits < 0))
    throw new Error('minUnits 须为非负整数');
  if (config.staleMs !== undefined &&
    (!Number.isInteger(config.staleMs) || config.staleMs <= 0))
    throw new Error('staleMs 须为正整数');

  const seen = new Set<string>();
  const incomplete: string[] = [];
  const zero: string[] = [];
  const mismatch: string[] = [];
  const compromised: string[] = [];
  const beforeWeights: number[] = [];
  const afterWeights: number[] = [];
  let kept = 0, capped = 0, floored = 0, dropped = 0;
  let removedMass = 0, addedMass = 0, maxDeviation = 0;
  let latest = -Infinity;
  const near = (a: number, b: number) =>
    Math.abs(a - b) <= Math.max(tol, Math.max(Math.abs(a), Math.abs(b)) * tol);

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
    const t = parseTime(u.trimmedAt, 'trimmedAt');
    if (t > now) throw new Error(`trimmedAt 未来时刻: ${unitId}`);
    latest = Math.max(latest, t);
    if (!ACTIONS.includes(u.action)) throw new Error(`action 未知: ${unitId}`);
    if (u.action !== 'kept') reqStr(u.trimRef, 'trimRef');
    nonNegFinite(u.weightBefore, 'weightBefore');
    if (u.weightAfter !== undefined) nonNegFinite(u.weightAfter, 'weightAfter');
    if (u.weightBefore === 0) zero.push(unitId);
    beforeWeights.push(u.weightBefore);
    if (u.weightAfter === undefined) {
      incomplete.push(unitId);
      continue;
    }
    afterWeights.push(u.weightAfter);
    removedMass += Math.max(u.weightBefore - u.weightAfter, 0);
    addedMass += Math.max(u.weightAfter - u.weightBefore, 0);

    let expected: number | null = null;
    let ok = true;
    if (u.action === 'kept') {
      kept += 1;
      expected = u.weightBefore;
      if (input.cap !== undefined && u.weightBefore > input.cap && !near(u.weightBefore, input.cap)) ok = false;
      if (input.floor !== undefined && u.weightBefore < input.floor && !near(u.weightBefore, input.floor)) ok = false;
      // redistribute 下 kept 单位承接摊回质量,after 可大于 before
      if (input.method === 'redistribute') {
        if (u.weightAfter < u.weightBefore && !near(u.weightAfter, u.weightBefore)) ok = false;
        expected = u.weightAfter;
      }
    } else if (u.action === 'capped') {
      capped += 1;
      if (input.cap === undefined || !(u.weightBefore > input.cap)) ok = false;
      expected = input.cap ?? null;
    } else if (u.action === 'floored') {
      floored += 1;
      if (input.floor === undefined || !(u.weightBefore < input.floor)) ok = false;
      expected = input.floor ?? null;
    } else {
      dropped += 1;
      if (input.method !== 'drop') ok = false;
      expected = 0;
    }
    if (expected !== null) {
      const dev = Math.abs(u.weightAfter - expected) /
        Math.max(expected, u.weightAfter, Number.EPSILON);
      maxDeviation = Math.max(maxDeviation, dev);
      if (!near(u.weightAfter, expected)) ok = false;
    }
    if (!ok) mismatch.push(unitId);
  }

  const n = input.units.length;
  const massBefore = beforeWeights.reduce((a, b) => a + b, 0);
  const massAfter = afterWeights.reduce((a, b) => a + b, 0);
  const trimmedCount = capped + floored + dropped;
  const trimmedRatio = n > 0 ? trimmedCount / n : null;
  const removedMassRatio = massBefore > 0 ? removedMass / massBefore : null;
  const essBefore = essOf(beforeWeights);
  const essAfter = afterWeights.length ? essOf(afterWeights) : null;
  const retainedCount = n - dropped;
  const essGainRatio =
    essBefore !== null && essAfter !== null && essBefore > 0 && n > 0 && retainedCount > 0
      ? (essAfter / retainedCount) / (essBefore / n)
      : null;
  const estimateShift =
    input.estimateBefore !== undefined && input.estimateAfter !== undefined &&
    input.estimateBefore !== 0
      ? Math.abs(input.estimateAfter - input.estimateBefore) / Math.abs(input.estimateBefore)
      : null;

  const massImbalance =
    incomplete.length === 0 && n > 0 &&
    (input.method === 'redistribute'
      ? !near(massAfter, massBefore)
      : !near(massAfter, massBefore - removedMass + addedMass));
  const overTrimmed =
    config.maxTrimmedRatio !== undefined && trimmedRatio !== null &&
    trimmedRatio > config.maxTrimmedRatio;
  const massRemovedExcess =
    config.maxMassRemovedRatio !== undefined && removedMassRatio !== null &&
    removedMassRatio > config.maxMassRemovedRatio;
  const estimateShiftExcess =
    config.maxEstimateShift !== undefined && estimateShift !== null &&
    estimateShift > config.maxEstimateShift;
  const notConverged =
    input.iterated === true &&
    ((config.maxIterations !== undefined &&
      (input.iterations as number) > config.maxIterations) ||
      Math.abs((input.claimedFinalDeviation as number) - maxDeviation) >
        Math.max(tol, maxDeviation * tol));
  const inefficient = essGainRatio !== null && essGainRatio < 1 - tol;
  const stale =
    config.staleMs !== undefined && latest !== -Infinity && now - latest > config.staleMs;
  const insufficient =
    n === 0 || (input.cap === undefined && input.floor === undefined) ||
    (config.minUnits !== undefined && n < config.minUnits);

  let totalMismatch: boolean | null = null;
  if (input.declaredUnitTotal !== undefined || input.declaredAfterMass !== undefined) {
    totalMismatch =
      (input.declaredUnitTotal !== undefined && input.declaredUnitTotal !== n) ||
      (input.declaredAfterMass !== undefined && !near(input.declaredAfterMass, massAfter));
  }

  let state: SourceTrimmingState = 'trimmed';
  if (compromised.length) state = 'compromised';
  else if (insufficient) state = 'insufficient-data';
  else if (stale) state = 'stale';
  else if (incomplete.length) state = 'incomplete';
  else if (zero.length) state = 'zero-weight';
  else if (mismatch.length) state = 'action-mismatch';
  else if (massImbalance) state = 'mass-imbalance';
  else if (overTrimmed) state = 'over-trimmed';
  else if (massRemovedExcess) state = 'mass-removed-excess';
  else if (estimateShiftExcess) state = 'estimate-shift';
  else if (notConverged) state = 'not-converged';
  else if (inefficient) state = 'inefficient';
  else if (totalMismatch) state = 'total-mismatch';

  const clean = state === 'trimmed';
  return {
    sourceId,
    state,
    method: input.method,
    unitCount: n,
    keptCount: kept,
    cappedCount: capped,
    flooredCount: floored,
    droppedCount: dropped,
    trimmedRatio,
    massBefore,
    massAfter,
    removedMass,
    addedMass,
    removedMassRatio,
    essBefore,
    essAfter,
    essGainRatio,
    weightRatioBefore: ratioOf(beforeWeights),
    weightRatioAfter: afterWeights.length ? ratioOf(afterWeights) : null,
    estimateShift,
    maxActionDeviation: n > 0 && incomplete.length < n ? maxDeviation : null,
    incompleteUnits: incomplete,
    zeroWeightUnits: zero,
    actionMismatchUnits: mismatch,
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

export function assertSourceTrimmingPassed(report: SourceTrimmingReport): void {
  if (!report.passed)
    throw new Error(`源修剪未通过: ${report.sourceId} state=${report.state}`);
}
