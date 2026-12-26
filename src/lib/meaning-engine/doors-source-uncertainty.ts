// 意义引擎源不确定度口径 · 真接线新功能片 (liudi-new-s2w153-1225, 2026-12-25)
//
// 管"源报的不确定度评定本身算不算数":与校准标准分工——
// 校准标准管标准件本身(保管/溯源/偏差),本片管不确定度
// 评定本身——评定方独不独立(不与源主/测量方同体)、预
// 算与方法在不在(预算表+评定方法指针)、声称量逐项评没
// 评、合成标准不确定度按分量重算对不对版、扩展不确定
// 度 U=k·uc 对不对版、单一分量有没有一家独大藏住其余、
// 相对不确定度超没超、复评跟没跟上、覆盖量够不够、有
// 没有被暂停/撤销/缩小范围;不拿自评/无预算/只评一项/
// 合成对不上/扩展对不上/零不确定度/过期/暂停的评定冒
// 充有效评定,更不拿不确定度报得小冒充源为真。预算与
// 方法只登记指针,本片不查外部登记簿、不冒充已核验预算。
// - 独立与预算先行:evaluatorId 与 sourceOwnerId 或
//   measurerId 任一相同判 self-assessed 自评不采信;有
//   效评定须 budgetRef(不确定度预算表)与 methodRef
//   (评定方法)齐全,缺一判 no-budget,不计入有效评
//   定——没预算表的数字校谁都不算数。
// - 量必须注入:requiredMeasurands 未注入判
//   insufficient-data 不垫判定;有效评定量并集缺一逐类
//   点名 measurand-gap。逐件实评量须为声称量子集,声
//   称了却没评的量逐件点名 unevaluated-measurand,不
//   计有效——只评一项不许声称全量不确定度。
// - 合成与扩展重算:分量 components 逐件给标准不确定度
//   standardUncertainty 与灵敏系数 sensitivity(未给
//   按 1),合成 uc=sqrt(Σ(c·u)²)(不相关假设,相关未
//   声明不垫);声称 claimedCombined 给了与重算相对差
//   超 mismatchTolerance(可配)判 combined-mismatch
//   不计有效。覆盖因子 coverageFactor 未给扩展恒 null
//   且 active 判 invalid-evaluation;给了 U=k·uc 重
//   算,声称 claimedExpanded 对不上判
//   expanded-mismatch 不计有效。分量全零 uc=0 判
//   zero-uncertainty 不计有效——完美测量不采信。
// - 独大与相对:最大分量方差占比 dominantShare 重算
//   (uc=0 恒 null);上限 maxDominantShare 注入了超限
//   判 dominant-component 不计有效,未注入不判定。相
//   对不确定度 U/|measuredValue| 测值未给或为零恒
//   null;上限 maxRelativeUncertainty 注入了超限判
//   relative-excess 不计有效,未注入不判定。
// - 逐件效力重算:active 须 evaluationRef 与
//   coverageFactor 齐全,缺一 invalid-evaluation;附
//   条件 conditionsRef 的有效评定判 conditional 不冒
//   充无条件评定;suspended 须 suspensionRef、
//   withdrawn 须 withdrawalRef、scope-reduced 须
//   reductionRef,无依据 invalid,有依据的不计有效并
//   逐件点名;scope-reduced 现行量以
//   reducedMeasurands 为准(须为原量真子集,否则直接
//   抛),覆盖按缩小量算。
// - 时效与复评:expiresAt<=issuedAt 直接抛;已过期不
//   计有效逐件点名 expired,过期占比分母零恒 null、超
//   maxExpiredRatio(可配)判 expired-excess、未注入
//   不判定;复评间隔 reviewIntervalMs 注入时,有效评
//   定缺 lastReviewedAt 或距 now 超间隔判
//   review-overdue,未注入不判定;续评窗
//   renewalWindowMs 注入时临近到期判 renewal-due,未
//   注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest 须
//   64 位十六进制,坏形直接抛;实查与评定绑定摘要不符
//   判 compromised 优先一切。
// - 声明对账:declaredValidTotal/
//   declaredMeasurandTotal 注入时逐数对版,不等判
//   total-mismatch,未注入恒 null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)或
//   空批判 insufficient-data。异源混入/重复
//   evaluationId/重复分量/未知量/未知状态/坏分量数值
//   直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判
//   读照常但 fetchAllowed 恒 false、passed 恒 false、
//   断言恒抛。
// - 本片只判读不确定度评定不真抓、不碰 D1;
//   delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进不确定度账冒充实测。

export type SourceUncertaintyMeasurand =
  | 'length'
  | 'mass'
  | 'temperature'
  | 'pressure'
  | 'voltage'
  | 'time';

export type SourceUncertaintyStatus =
  | 'active'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced';

export type SourceUncertaintyComponentKind = 'type-a' | 'type-b';

export interface SourceUncertaintyComponent {
  componentId: string;
  kind: SourceUncertaintyComponentKind;
  /** 标准不确定度,须有限且 >= 0。 */
  standardUncertainty: number;
  /** 灵敏系数;未给按 1。 */
  sensitivity?: number;
}

export interface SourceUncertaintyUnit {
  evaluationId: string;
  sourceId: string;
  /** 测量方,评定方不得与之同体。 */
  measurerId: string;
  /** 不确定度评定方。 */
  evaluatorId: string;
  /** 不确定度预算表指针;只登记不查登记簿。 */
  budgetRef?: string;
  /** 评定方法指针;只登记不查登记簿。 */
  methodRef?: string;
  /** 声称覆盖的量。 */
  measurands: SourceUncertaintyMeasurand[];
  /** 实际逐项评过的量,须为 measurands 子集。 */
  evaluatedMeasurands: SourceUncertaintyMeasurand[];
  /** scope-reduced 时的现行量,须为 measurands 真子集。 */
  reducedMeasurands?: SourceUncertaintyMeasurand[];
  /** 预算分量;合成按不相关假设重算。 */
  components: SourceUncertaintyComponent[];
  claimedStatus: SourceUncertaintyStatus;
  subjectDigest: string;
  observedSubjectDigest?: string;
  evaluationRef?: string;
  /** 覆盖因子 k;未给扩展恒 null 且 active 无效。 */
  coverageFactor?: number;
  /** 声称合成标准不确定度;给了与重算对版。 */
  claimedCombined?: number;
  /** 声称扩展不确定度;给了与 k·uc 对版。 */
  claimedExpanded?: number;
  /** 测值;相对不确定度分母,未给或零恒 null。 */
  measuredValue?: number;
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  reductionRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastReviewedAt?: string;
}

export interface SourceUncertaintyInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceUncertaintyUnit[];
  requiredMeasurands?: SourceUncertaintyMeasurand[];
  declaredValidTotal?: number;
  declaredMeasurandTotal?: number;
  now: string;
}

export interface SourceUncertaintyConfig {
  reviewIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  /** 单一分量方差占比上限;未注入不判定。 */
  maxDominantShare?: number;
  /** 相对不确定度上限;未注入不判定。 */
  maxRelativeUncertainty?: number;
  /** 声称与重算相对差容差;未注入按 1e-9。 */
  mismatchTolerance?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceUncertaintyVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-assessed'
  | 'no-budget'
  | 'invalid-evaluation'
  | 'unevaluated-measurand'
  | 'zero-uncertainty'
  | 'combined-mismatch'
  | 'expanded-mismatch'
  | 'dominant-component'
  | 'relative-excess'
  | 'suspended'
  | 'withdrawn'
  | 'measurand-gap'
  | 'scope-reduced'
  | 'review-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceUncertaintyFinding {
  evaluationId: string;
  evaluatorId: string;
  measurerId: string;
  claimedStatus: SourceUncertaintyStatus;
  countsAsValid: boolean;
  effectiveMeasurands: SourceUncertaintyMeasurand[];
  unevaluatedMeasurands: SourceUncertaintyMeasurand[];
  /** 重算合成标准不确定度 uc。 */
  combinedUncertainty: number;
  /** 重算扩展不确定度 U=k·uc;k 未给恒 null。 */
  expandedUncertainty: number | null;
  /** 最大分量方差占比;uc=0 恒 null。 */
  dominantShare: number | null;
  /** 相对不确定度 U/|测值|;测值未给/零或 U 未给恒 null。 */
  relativeUncertainty: number | null;
  issues: string[];
}

export interface SourceUncertaintyReport {
  sourceId: string;
  verdict: SourceUncertaintyVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfAssessedCount: number;
  noBudgetCount: number;
  invalidCount: number;
  unevaluatedCount: number;
  zeroUncertaintyCount: number;
  combinedMismatchCount: number;
  expandedMismatchCount: number;
  dominantComponentCount: number;
  relativeExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  scopeReducedCount: number;
  conditionalCount: number;
  reviewOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredMeasurands: SourceUncertaintyMeasurand[];
  missingMeasurands: SourceUncertaintyMeasurand[];
  findings: SourceUncertaintyFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredMeasurandTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const MEASURANDS: SourceUncertaintyMeasurand[] = [
  'length',
  'mass',
  'temperature',
  'pressure',
  'voltage',
  'time',
];
const STATUSES: SourceUncertaintyStatus[] = [
  'active',
  'suspended',
  'withdrawn',
  'scope-reduced',
];
const KINDS: SourceUncertaintyComponentKind[] = ['type-a', 'type-b'];

function checkMeasurands(
  measurands: SourceUncertaintyMeasurand[],
  id: string,
): void {
  if (measurands.length === 0) throw new Error(`empty measurands: ${id}`);
  for (const m of measurands) {
    if (!MEASURANDS.includes(m)) throw new Error(`unknown measurand: ${id}`);
  }
  if (new Set(measurands).size !== measurands.length) {
    throw new Error(`duplicate measurand: ${id}`);
  }
}

function relDiff(claimed: number, recomputed: number): number {
  if (recomputed === 0) return claimed === 0 ? 0 : Infinity;
  return Math.abs(claimed - recomputed) / Math.abs(recomputed);
}

export function assessSourceUncertainty(
  input: SourceUncertaintyInput,
  config: SourceUncertaintyConfig = {},
): SourceUncertaintyReport {
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (
    config.maxDominantShare !== undefined &&
    !(config.maxDominantShare >= 0 && config.maxDominantShare <= 1)
  ) {
    throw new Error('maxDominantShare must be in [0,1]');
  }
  if (
    config.maxRelativeUncertainty !== undefined &&
    !(config.maxRelativeUncertainty >= 0)
  ) {
    throw new Error('maxRelativeUncertainty must be >= 0');
  }
  if (
    config.mismatchTolerance !== undefined &&
    !(config.mismatchTolerance >= 0)
  ) {
    throw new Error('mismatchTolerance must be >= 0');
  }
  if (input.requiredMeasurands !== undefined) {
    checkMeasurands(input.requiredMeasurands, 'requiredMeasurands');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');
  const tolerance = config.mismatchTolerance ?? 1e-9;

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) {
      throw new Error(`foreign source unit: ${u.evaluationId}`);
    }
    if (seenIds.has(u.evaluationId)) {
      throw new Error(`duplicate evaluationId: ${u.evaluationId}`);
    }
    seenIds.add(u.evaluationId);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.evaluationId}`);
    }
    checkMeasurands(u.measurands, u.evaluationId);
    checkMeasurands(u.evaluatedMeasurands, u.evaluationId);
    for (const m of u.evaluatedMeasurands) {
      if (!u.measurands.includes(m)) {
        throw new Error(
          `evaluated measurand outside claimed measurands: ${u.evaluationId}`,
        );
      }
    }
    if (u.reducedMeasurands !== undefined) {
      checkMeasurands(u.reducedMeasurands, u.evaluationId);
      for (const m of u.reducedMeasurands) {
        if (!u.measurands.includes(m)) {
          throw new Error(
            `reduced measurand outside original measurands: ${u.evaluationId}`,
          );
        }
      }
      if (u.reducedMeasurands.length >= u.measurands.length) {
        throw new Error(
          `reduced measurands not smaller than original: ${u.evaluationId}`,
        );
      }
    }
    if (u.components.length === 0) {
      throw new Error(`empty components: ${u.evaluationId}`);
    }
    const seenComponents = new Set<string>();
    for (const c of u.components) {
      if (seenComponents.has(c.componentId)) {
        throw new Error(`duplicate componentId: ${u.evaluationId}`);
      }
      seenComponents.add(c.componentId);
      if (!KINDS.includes(c.kind)) {
        throw new Error(`unknown component kind: ${u.evaluationId}`);
      }
      if (
        !(
          Number.isFinite(c.standardUncertainty) &&
          c.standardUncertainty >= 0
        )
      ) {
        throw new Error(`bad standardUncertainty: ${u.evaluationId}`);
      }
      if (c.sensitivity !== undefined && !Number.isFinite(c.sensitivity)) {
        throw new Error(`bad sensitivity: ${u.evaluationId}`);
      }
    }
    if (
      u.coverageFactor !== undefined &&
      !(Number.isFinite(u.coverageFactor) && u.coverageFactor > 0)
    ) {
      throw new Error(`bad coverageFactor: ${u.evaluationId}`);
    }
    if (
      u.claimedCombined !== undefined &&
      !(Number.isFinite(u.claimedCombined) && u.claimedCombined >= 0)
    ) {
      throw new Error(`bad claimedCombined: ${u.evaluationId}`);
    }
    if (
      u.claimedExpanded !== undefined &&
      !(Number.isFinite(u.claimedExpanded) && u.claimedExpanded >= 0)
    ) {
      throw new Error(`bad claimedExpanded: ${u.evaluationId}`);
    }
    if (u.measuredValue !== undefined && !Number.isFinite(u.measuredValue)) {
      throw new Error(`bad measuredValue: ${u.evaluationId}`);
    }
    if (!DIGEST_RE.test(u.subjectDigest)) {
      throw new Error(`bad subject digest: ${u.evaluationId}`);
    }
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.evaluationId}`);
      }
      if (
        u.observedSubjectDigest.toLowerCase() !==
        u.subjectDigest.toLowerCase()
      ) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) {
      throw new Error(`bad issuedAt: ${u.evaluationId}`);
    }
    if (!Number.isFinite(expires)) {
      throw new Error(`bad expiresAt: ${u.evaluationId}`);
    }
    if (issued > nowMs) {
      throw new Error(`issuedAt in future: ${u.evaluationId}`);
    }
    if (expires <= issued) {
      throw new Error(`expiresAt not after issuedAt: ${u.evaluationId}`);
    }
    if (u.lastReviewedAt !== undefined) {
      const r = Date.parse(u.lastReviewedAt);
      if (!Number.isFinite(r)) {
        throw new Error(`bad lastReviewedAt: ${u.evaluationId}`);
      }
      if (r > nowMs) {
        throw new Error(`lastReviewedAt in future: ${u.evaluationId}`);
      }
      if (r < issued) {
        throw new Error(`lastReviewedAt before issuedAt: ${u.evaluationId}`);
      }
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfAssessedCount = 0;
  let noBudgetCount = 0;
  let invalidCount = 0;
  let unevaluatedCount = 0;
  let zeroUncertaintyCount = 0;
  let combinedMismatchCount = 0;
  let expandedMismatchCount = 0;
  let dominantComponentCount = 0;
  let relativeExcessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let scopeReducedCount = 0;
  let conditionalCount = 0;
  let reviewOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceUncertaintyFinding[] = [];
  const covered = new Set<SourceUncertaintyMeasurand>();

  for (const u of input.units) {
    const issues: string[] = [];
    const self =
      u.evaluatorId === input.sourceOwnerId ||
      u.evaluatorId === u.measurerId;
    const hasBudget = !!u.budgetRef && !!u.methodRef;
    const expired = Date.parse(u.expiresAt) <= nowMs;
    const effectiveMeasurands =
      u.claimedStatus === 'scope-reduced' && u.reducedMeasurands
        ? u.reducedMeasurands
        : u.measurands;
    const unevaluatedMeasurands = effectiveMeasurands.filter(
      (m) => !u.evaluatedMeasurands.includes(m),
    );
    const variances = u.components.map((c) => {
      const term = (c.sensitivity ?? 1) * c.standardUncertainty;
      return term * term;
    });
    const totalVariance = variances.reduce((a, b) => a + b, 0);
    const combinedUncertainty = Math.sqrt(totalVariance);
    const expandedUncertainty =
      u.coverageFactor === undefined
        ? null
        : u.coverageFactor * combinedUncertainty;
    const dominantShare =
      totalVariance === 0
        ? null
        : Math.max(...variances) / totalVariance;
    const relativeUncertainty =
      expandedUncertainty === null ||
      u.measuredValue === undefined ||
      u.measuredValue === 0
        ? null
        : expandedUncertainty / Math.abs(u.measuredValue);
    const live =
      u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced';
    const zeroUncertainty = live && combinedUncertainty === 0;
    const combinedMismatch =
      live &&
      u.claimedCombined !== undefined &&
      relDiff(u.claimedCombined, combinedUncertainty) > tolerance;
    const expandedMismatch =
      live &&
      u.claimedExpanded !== undefined &&
      expandedUncertainty !== null &&
      relDiff(u.claimedExpanded, expandedUncertainty) > tolerance;
    const dominantComponent =
      live &&
      config.maxDominantShare !== undefined &&
      dominantShare !== null &&
      dominantShare > config.maxDominantShare;
    const relativeExcess =
      live &&
      config.maxRelativeUncertainty !== undefined &&
      relativeUncertainty !== null &&
      relativeUncertainty > config.maxRelativeUncertainty;

    let invalid = false;
    if (live) {
      if (!u.evaluationRef || u.coverageFactor === undefined) invalid = true;
      if (
        u.claimedStatus === 'scope-reduced' &&
        (!u.reductionRef || !u.reducedMeasurands)
      ) {
        invalid = true;
      }
    } else if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) invalid = true;
    } else if (!u.withdrawalRef) {
      invalid = true;
    }

    if (self) {
      issues.push('self-assessed');
      selfAssessedCount += 1;
    }
    if (!hasBudget) {
      issues.push('no-budget');
      noBudgetCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-evaluation');
      invalidCount += 1;
    }
    if (live && unevaluatedMeasurands.length > 0) {
      issues.push('unevaluated-measurand');
      unevaluatedCount += 1;
    }
    if (zeroUncertainty) {
      issues.push('zero-uncertainty');
      zeroUncertaintyCount += 1;
    }
    if (combinedMismatch) {
      issues.push('combined-mismatch');
      combinedMismatchCount += 1;
    }
    if (expandedMismatch) {
      issues.push('expanded-mismatch');
      expandedMismatchCount += 1;
    }
    if (dominantComponent) {
      issues.push('dominant-component');
      dominantComponentCount += 1;
    }
    if (relativeExcess) {
      issues.push('relative-excess');
      relativeExcessCount += 1;
    }
    if (!invalid && u.claimedStatus === 'suspended') {
      issues.push('suspended');
      suspendedCount += 1;
    }
    if (!invalid && u.claimedStatus === 'withdrawn') {
      issues.push('withdrawn');
      withdrawnCount += 1;
    }
    if (!invalid && u.claimedStatus === 'scope-reduced') {
      issues.push('scope-reduced');
      scopeReducedCount += 1;
    }

    const counts =
      !self &&
      hasBudget &&
      !expired &&
      !invalid &&
      unevaluatedMeasurands.length === 0 &&
      !zeroUncertainty &&
      !combinedMismatch &&
      !expandedMismatch &&
      !dominantComponent &&
      !relativeExcess &&
      live;
    if (counts) {
      validCount += 1;
      for (const m of effectiveMeasurands) covered.add(m);
      if (u.conditionsRef) {
        issues.push('conditional');
        conditionalCount += 1;
      }
      if (config.reviewIntervalMs !== undefined) {
        const overdue =
          u.lastReviewedAt === undefined ||
          nowMs - Date.parse(u.lastReviewedAt) > config.reviewIntervalMs;
        if (overdue) {
          issues.push('review-overdue');
          reviewOverdueCount += 1;
        }
      }
      if (
        config.renewalWindowMs !== undefined &&
        Date.parse(u.expiresAt) - nowMs <= config.renewalWindowMs
      ) {
        issues.push('renewal-due');
        renewalDueCount += 1;
      }
    }
    findings.push({
      evaluationId: u.evaluationId,
      evaluatorId: u.evaluatorId,
      measurerId: u.measurerId,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
      effectiveMeasurands,
      unevaluatedMeasurands,
      combinedUncertainty,
      expandedUncertainty,
      dominantShare,
      relativeUncertainty,
      issues,
    });
  }

  const unitCount = input.units.length;
  const coveredMeasurands = MEASURANDS.filter((m) => covered.has(m));
  const missingMeasurands = (input.requiredMeasurands ?? []).filter(
    (m) => !covered.has(m),
  );
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredMeasurandTotalMatches =
    input.declaredMeasurandTotal === undefined
      ? null
      : input.declaredMeasurandTotal === coveredMeasurands.length;

  const minUnits = config.minUnits ?? 1;
  const insufficient =
    unitCount < minUnits || input.requiredMeasurands === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceUncertaintyVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfAssessedCount > 0) verdict = 'self-assessed';
  else if (noBudgetCount > 0) verdict = 'no-budget';
  else if (invalidCount > 0) verdict = 'invalid-evaluation';
  else if (unevaluatedCount > 0) verdict = 'unevaluated-measurand';
  else if (zeroUncertaintyCount > 0) verdict = 'zero-uncertainty';
  else if (combinedMismatchCount > 0) verdict = 'combined-mismatch';
  else if (expandedMismatchCount > 0) verdict = 'expanded-mismatch';
  else if (dominantComponentCount > 0) verdict = 'dominant-component';
  else if (relativeExcessCount > 0) verdict = 'relative-excess';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingMeasurands.length > 0) verdict = 'measurand-gap';
  else if (scopeReducedCount > 0) verdict = 'scope-reduced';
  else if (reviewOverdueCount > 0) verdict = 'review-overdue';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (conditionalCount > 0) verdict = 'conditional';
  else if (renewalDueCount > 0) verdict = 'renewal-due';
  else if (
    declaredValidTotalMatches === false ||
    declaredMeasurandTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  }

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    expiredCount,
    selfAssessedCount,
    noBudgetCount,
    invalidCount,
    unevaluatedCount,
    zeroUncertaintyCount,
    combinedMismatchCount,
    expandedMismatchCount,
    dominantComponentCount,
    relativeExcessCount,
    suspendedCount,
    withdrawnCount,
    scopeReducedCount,
    conditionalCount,
    reviewOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredMeasurands,
    missingMeasurands,
    findings,
    declaredValidTotalMatches,
    declaredMeasurandTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceUncertaintyClean(
  report: SourceUncertaintyReport,
): void {
  if (!report.passed) {
    throw new Error(`source uncertainty not clean: ${report.verdict}`);
  }
}
