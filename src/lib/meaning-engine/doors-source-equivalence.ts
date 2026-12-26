// 意义引擎源等效口径 · 真接线新功能片 (liudi-new-s2w149-1225, 2026-12-25)
//
// 管"两个标准/体系被判等效这件事本身还算不算数":与
// 承认分工——承认管承认决定、承认方有没有互认协议,
// 本片管等效判定本身——判定方独不独立(不与任一侧
// 体系主/源主同体)、比对基准在不在、逐维比没比、
// 残余差异有没有被藏、等效范围覆没覆盖、复核跟没
// 跟上、有没有被暂停/撤销/缩小范围;不拿自判/无基
// 准/只比一维/藏差异/过期/暂停的等效冒充有效等效,
// 更不拿等效齐全冒充源为真。基准与比对只登记指针,
// 本片不查外部登记簿、不冒充已核验体系资质。
// - 独立与基准先行:evaluatorId 与 leftOwnerId、
//   rightOwnerId 或 sourceOwnerId 任一相同判
//   self-assessed 自判不采信;等效须 benchmarkRef
//   (比对基准)齐全,缺失判 no-benchmark,不计入有
//   效等效。两侧体系标识相同(自己与自己等效)直接
//   抛——同体等效是恒真废话,不进账。
// - 维度必须注入:requiredDimensions 未注入判
//   insufficient-data 不垫判定;有效等效维度并集缺
//   一逐类点名 dimension-gap。逐件比对维度须为声称
//   维度子集,声称了却没比的维度逐件点名
//   uncompared-dimension,不计有效——只比一维不许
//   声称全维等效。
// - 逐件效力重算:active 须 determinationRef(等效判
//   定)与 comparisonRef(逐维比对记录)齐全,缺一
//   invalid-equivalence;残余差异 residualDifferences
//   非空却无 gapAnalysisRef(差异分析)判
//   undisclosed-difference 不计有效(藏差异的等效不
//   算数),有分析的有效等效判 conditional 不冒充无
//   条件等效;附条件 conditionsRef 同判 conditional;
//   suspended 须 suspensionRef、withdrawn 须
//   withdrawalRef、scope-reduced 须 reductionRef,
//   无依据 invalid,有依据的不计有效并逐件点名;
//   scope-reduced 的现行维度以 reducedDimensions
//   为准(须为原维度真子集,否则直接抛),缩小后覆
//   盖按缩小维度算。
// - 时效与复核:expiresAt<=issuedAt 直接抛;已过期
//   不计有效逐件点名 expired,过期占比分母零恒
//   null、超 maxExpiredRatio(可配)判
//   expired-excess、未注入不判定;复核间隔
//   reviewIntervalMs 注入时,有效等效缺
//   lastReviewAt 或距 now 超间隔判 review-overdue,
//   未注入不判定;续判窗 renewalWindowMs 注入时临
//   近到期判 renewal-due,未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest
//   须 64 位十六进制,坏形直接抛;实查与等效绑定
//   摘要不符判 compromised 优先一切——等效的是另
//   一件东西,等效作废。
// - 声明对账:declaredValidTotal/
//   declaredDimensionTotal 注入时逐数对版(有效件
//   数/有效维度并集数),不等判 total-mismatch,未
//   注入恒 null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)
//   或空批判 insufficient-data。异源混入/重复
//   equivalenceId/未知维度/未知状态直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读等效不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进等效账冒充实测。

export type SourceEquivalenceDimension =
  | 'technical'
  | 'procedural'
  | 'outcome'
  | 'governance'
  | 'audit'
  | 'data-quality';

export type SourceEquivalenceStatus =
  | 'active'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced';

export interface SourceEquivalenceUnit {
  equivalenceId: string;
  sourceId: string;
  /** 等效两侧体系标识,不得相同。 */
  leftSystemId: string;
  rightSystemId: string;
  /** 两侧体系主,判定方不得与任一同体。 */
  leftOwnerId: string;
  rightOwnerId: string;
  /** 发等效判定的判定方。 */
  evaluatorId: string;
  /** 比对基准指针;只登记不查登记簿。 */
  benchmarkRef?: string;
  /** 声称等效的维度。 */
  dimensions: SourceEquivalenceDimension[];
  /** 实际逐维比对过的维度,须为 dimensions 子集。 */
  comparedDimensions: SourceEquivalenceDimension[];
  /** scope-reduced 时的现行维度,须为 dimensions 真子集。 */
  reducedDimensions?: SourceEquivalenceDimension[];
  claimedStatus: SourceEquivalenceStatus;
  /** 等效绑定的被判对象摘要。 */
  subjectDigest: string;
  observedSubjectDigest?: string;
  /** 等效判定指针。 */
  determinationRef?: string;
  /** 逐维比对记录指针。 */
  comparisonRef?: string;
  /** 残余差异清单;非空须有 gapAnalysisRef。 */
  residualDifferences?: string[];
  /** 残余差异分析指针。 */
  gapAnalysisRef?: string;
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  reductionRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastReviewAt?: string;
}

export interface SourceEquivalenceInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceEquivalenceUnit[];
  requiredDimensions?: SourceEquivalenceDimension[];
  declaredValidTotal?: number;
  declaredDimensionTotal?: number;
  now: string;
}

export interface SourceEquivalenceConfig {
  reviewIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceEquivalenceVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-assessed'
  | 'no-benchmark'
  | 'invalid-equivalence'
  | 'uncompared-dimension'
  | 'undisclosed-difference'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced'
  | 'dimension-gap'
  | 'review-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceEquivalenceFinding {
  equivalenceId: string;
  leftSystemId: string;
  rightSystemId: string;
  evaluatorId: string;
  claimedStatus: SourceEquivalenceStatus;
  countsAsValid: boolean;
  effectiveDimensions: SourceEquivalenceDimension[];
  uncomparedDimensions: SourceEquivalenceDimension[];
  issues: string[];
}

export interface SourceEquivalenceReport {
  sourceId: string;
  verdict: SourceEquivalenceVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfAssessedCount: number;
  noBenchmarkCount: number;
  invalidCount: number;
  uncomparedCount: number;
  undisclosedDifferenceCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  scopeReducedCount: number;
  conditionalCount: number;
  reviewOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredDimensions: SourceEquivalenceDimension[];
  missingDimensions: SourceEquivalenceDimension[];
  findings: SourceEquivalenceFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredDimensionTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const DIMENSIONS: SourceEquivalenceDimension[] = [
  'technical',
  'procedural',
  'outcome',
  'governance',
  'audit',
  'data-quality',
];
const STATUSES: SourceEquivalenceStatus[] = [
  'active',
  'suspended',
  'withdrawn',
  'scope-reduced',
];

function checkDimensions(
  dimensions: SourceEquivalenceDimension[],
  id: string,
): void {
  if (dimensions.length === 0) throw new Error(`empty dimensions: ${id}`);
  for (const d of dimensions) {
    if (!DIMENSIONS.includes(d)) throw new Error(`unknown dimension: ${id}`);
  }
  if (new Set(dimensions).size !== dimensions.length) {
    throw new Error(`duplicate dimension: ${id}`);
  }
}

export function assessSourceEquivalence(
  input: SourceEquivalenceInput,
  config: SourceEquivalenceConfig = {},
): SourceEquivalenceReport {
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (input.requiredDimensions !== undefined) {
    checkDimensions(input.requiredDimensions, 'requiredDimensions');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) {
      throw new Error(`foreign source unit: ${u.equivalenceId}`);
    }
    if (seenIds.has(u.equivalenceId)) {
      throw new Error(`duplicate equivalenceId: ${u.equivalenceId}`);
    }
    seenIds.add(u.equivalenceId);
    if (u.leftSystemId === u.rightSystemId) {
      throw new Error(`equivalence of system with itself: ${u.equivalenceId}`);
    }
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.equivalenceId}`);
    }
    checkDimensions(u.dimensions, u.equivalenceId);
    checkDimensions(u.comparedDimensions, u.equivalenceId);
    for (const d of u.comparedDimensions) {
      if (!u.dimensions.includes(d)) {
        throw new Error(
          `compared dimension outside claimed dimensions: ${u.equivalenceId}`,
        );
      }
    }
    if (u.reducedDimensions !== undefined) {
      checkDimensions(u.reducedDimensions, u.equivalenceId);
      for (const d of u.reducedDimensions) {
        if (!u.dimensions.includes(d)) {
          throw new Error(
            `reduced dimension outside original dimensions: ${u.equivalenceId}`,
          );
        }
      }
      if (u.reducedDimensions.length >= u.dimensions.length) {
        throw new Error(
          `reduced dimensions not smaller than original: ${u.equivalenceId}`,
        );
      }
    }
    if (!DIGEST_RE.test(u.subjectDigest)) {
      throw new Error(`bad subject digest: ${u.equivalenceId}`);
    }
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.equivalenceId}`);
      }
      if (u.observedSubjectDigest.toLowerCase() !== u.subjectDigest.toLowerCase()) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) throw new Error(`bad issuedAt: ${u.equivalenceId}`);
    if (!Number.isFinite(expires)) throw new Error(`bad expiresAt: ${u.equivalenceId}`);
    if (issued > nowMs) throw new Error(`issuedAt in future: ${u.equivalenceId}`);
    if (expires <= issued) {
      throw new Error(`expiresAt not after issuedAt: ${u.equivalenceId}`);
    }
    if (u.lastReviewAt !== undefined) {
      const re = Date.parse(u.lastReviewAt);
      if (!Number.isFinite(re)) {
        throw new Error(`bad lastReviewAt: ${u.equivalenceId}`);
      }
      if (re > nowMs) throw new Error(`lastReviewAt in future: ${u.equivalenceId}`);
      if (re < issued) {
        throw new Error(`lastReviewAt before issuedAt: ${u.equivalenceId}`);
      }
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfAssessedCount = 0;
  let noBenchmarkCount = 0;
  let invalidCount = 0;
  let uncomparedCount = 0;
  let undisclosedDifferenceCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let scopeReducedCount = 0;
  let conditionalCount = 0;
  let reviewOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceEquivalenceFinding[] = [];
  const covered = new Set<SourceEquivalenceDimension>();

  for (const u of input.units) {
    const issues: string[] = [];
    const self =
      u.evaluatorId === u.leftOwnerId ||
      u.evaluatorId === u.rightOwnerId ||
      u.evaluatorId === input.sourceOwnerId;
    const hasBenchmark = !!u.benchmarkRef;
    const expired = Date.parse(u.expiresAt) <= nowMs;
    const effectiveDimensions =
      u.claimedStatus === 'scope-reduced' && u.reducedDimensions
        ? u.reducedDimensions
        : u.dimensions;
    const uncomparedDimensions = effectiveDimensions.filter(
      (d) => !u.comparedDimensions.includes(d),
    );
    const hasResidual = (u.residualDifferences ?? []).length > 0;
    const undisclosed =
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced') &&
      hasResidual &&
      !u.gapAnalysisRef;

    let invalid = false;
    if (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced') {
      if (!u.determinationRef || !u.comparisonRef) invalid = true;
      if (
        u.claimedStatus === 'scope-reduced' &&
        (!u.reductionRef || !u.reducedDimensions)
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
    if (!hasBenchmark) {
      issues.push('no-benchmark');
      noBenchmarkCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-equivalence');
      invalidCount += 1;
    }
    if (
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced') &&
      uncomparedDimensions.length > 0
    ) {
      issues.push('uncompared-dimension');
      uncomparedCount += 1;
    }
    if (undisclosed) {
      issues.push('undisclosed-difference');
      undisclosedDifferenceCount += 1;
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
      hasBenchmark &&
      !expired &&
      !invalid &&
      uncomparedDimensions.length === 0 &&
      !undisclosed &&
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced');
    if (counts) {
      validCount += 1;
      for (const d of effectiveDimensions) covered.add(d);
      if (u.conditionsRef || hasResidual) {
        issues.push('conditional');
        conditionalCount += 1;
      }
      if (config.reviewIntervalMs !== undefined) {
        const overdue =
          u.lastReviewAt === undefined ||
          nowMs - Date.parse(u.lastReviewAt) > config.reviewIntervalMs;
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
      equivalenceId: u.equivalenceId,
      leftSystemId: u.leftSystemId,
      rightSystemId: u.rightSystemId,
      evaluatorId: u.evaluatorId,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
      effectiveDimensions,
      uncomparedDimensions,
      issues,
    });
  }

  const unitCount = input.units.length;
  const coveredDimensions = DIMENSIONS.filter((d) => covered.has(d));
  const missingDimensions = (input.requiredDimensions ?? []).filter(
    (d) => !covered.has(d),
  );
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredDimensionTotalMatches =
    input.declaredDimensionTotal === undefined
      ? null
      : input.declaredDimensionTotal === coveredDimensions.length;

  const minUnits = config.minUnits ?? 1;
  const insufficient = unitCount < minUnits || input.requiredDimensions === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceEquivalenceVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfAssessedCount > 0) verdict = 'self-assessed';
  else if (noBenchmarkCount > 0) verdict = 'no-benchmark';
  else if (invalidCount > 0) verdict = 'invalid-equivalence';
  else if (uncomparedCount > 0) verdict = 'uncompared-dimension';
  else if (undisclosedDifferenceCount > 0) verdict = 'undisclosed-difference';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingDimensions.length > 0) verdict = 'dimension-gap';
  else if (scopeReducedCount > 0) verdict = 'scope-reduced';
  else if (reviewOverdueCount > 0) verdict = 'review-overdue';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (conditionalCount > 0) verdict = 'conditional';
  else if (renewalDueCount > 0) verdict = 'renewal-due';
  else if (
    declaredValidTotalMatches === false ||
    declaredDimensionTotalMatches === false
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
    noBenchmarkCount,
    invalidCount,
    uncomparedCount,
    undisclosedDifferenceCount,
    suspendedCount,
    withdrawnCount,
    scopeReducedCount,
    conditionalCount,
    reviewOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredDimensions,
    missingDimensions,
    findings,
    declaredValidTotalMatches,
    declaredDimensionTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceEquivalenceClean(report: SourceEquivalenceReport): void {
  if (!report.passed) throw new Error(`source equivalence not clean: ${report.verdict}`);
}
