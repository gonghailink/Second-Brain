// 意义引擎源校准标准口径 · 真接线新功能片 (liudi-new-s2w151-1225, 2026-12-25)
//
// 管"校准用的标准件本身还算不算数":与基准分工——基准
// 管拿来比对的那把尺子(定标/参照/基线漂移),本片管校
// 准标准件本身——保管方独不独立(不与源主/校准方同
// 体)、量值溯源链在不在(上级标准+溯源链指针)、声称量
// 逐项校没校、不确定度报没报/超没超、校准点偏差在不
// 在容差内、复校跟没跟上、覆盖量够不够、有没有被暂
// 停/撤销/缩小范围;不拿自持/无溯源/只校一项/不确定度
// 超限/偏差超容差/过期/暂停的标准冒充有效标准,更不拿
// 标准齐全冒充源为真。溯源与不确定度只登记指针与数值,
// 本片不查外部登记簿、不冒充已核验溯源链。
// - 独立与溯源先行:custodianId 与 sourceOwnerId 或
//   calibratorId 任一相同判 self-held 自持不采信;有
//   效标准须 referenceStandardRef(上级标准)与
//   traceabilityChainRef(溯源链)齐全,缺一判
//   no-traceability,不计入有效标准——溯源断了的标准
//   校谁都不算数。
// - 量必须注入:requiredQuantities 未注入判
//   insufficient-data 不垫判定;有效标准量并集缺一逐
//   类点名 quantity-gap。逐件实校量须为声称量子集,
//   声称了却没校的量逐件点名 uncalibrated-quantity,
//   不计有效——只校一项不许声称全量标准。
// - 不确定度与偏差重算:expandedUncertainty 未给恒
//   null 不垫判定;上限 maxUncertainty 注入了超限判
//   uncertainty-excess 不计有效。校准点 nominalValue
//   与 observedValue 都给时重算偏差率
//   |观测-标称|/|标称|(标称零恒 null);容差
//   toleranceRatio 未注入不判定,超容差判
//   out-of-tolerance 不计有效。只给其一偏差恒 null。
// - 逐件效力重算:active 须 standardDefinitionRef 与
//   uncertaintyRef 齐全,缺一 invalid-standard;附条
//   件 conditionsRef 的有效标准判 conditional 不冒充
//   无条件标准;suspended 须 suspensionRef、withdrawn
//   须 withdrawalRef、scope-reduced 须 reductionRef,
//   无依据 invalid,有依据的不计有效并逐件点名;
//   scope-reduced 现行量以 reducedQuantities 为准
//   (须为原量真子集,否则直接抛),覆盖按缩小量算。
// - 时效与复校:expiresAt<=issuedAt 直接抛;已过期不
//   计有效逐件点名 expired,过期占比分母零恒 null、
//   超 maxExpiredRatio(可配)判 expired-excess、未注
//   入不判定;复校间隔 recalibrationIntervalMs 注入
//   时,有效标准缺 lastRecalibratedAt 或距 now 超间隔
//   判 recalibration-overdue,未注入不判定;续标窗
//   renewalWindowMs 注入时临近到期判 renewal-due,
//   未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest 须
//   64 位十六进制,坏形直接抛;实查与标准绑定摘要不
//   符判 compromised 优先一切。
// - 声明对账:declaredValidTotal/declaredQuantityTotal
//   注入时逐数对版,不等判 total-mismatch,未注入恒
//   null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)或
//   空批判 insufficient-data。异源混入/重复
//   standardId/未知量/未知状态直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判
//   读照常但 fetchAllowed 恒 false、passed 恒 false、
//   断言恒抛。
// - 本片只判读校准标准不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进校准标准账冒充实测。

export type SourceCalibrationQuantity =
  | 'length'
  | 'mass'
  | 'temperature'
  | 'pressure'
  | 'voltage'
  | 'time';

export type SourceCalibrationStandardStatus =
  | 'active'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced';

export interface SourceCalibrationStandardUnit {
  standardId: string;
  sourceId: string;
  /** 校准方,保管方不得与之同体。 */
  calibratorId: string;
  /** 标准保管方。 */
  custodianId: string;
  /** 上级标准指针;只登记不查登记簿。 */
  referenceStandardRef?: string;
  /** 量值溯源链指针;只登记不查登记簿。 */
  traceabilityChainRef?: string;
  /** 声称覆盖的量。 */
  quantities: SourceCalibrationQuantity[];
  /** 实际逐项校过的量,须为 quantities 子集。 */
  calibratedQuantities: SourceCalibrationQuantity[];
  /** scope-reduced 时的现行量,须为 quantities 真子集。 */
  reducedQuantities?: SourceCalibrationQuantity[];
  claimedStatus: SourceCalibrationStandardStatus;
  subjectDigest: string;
  observedSubjectDigest?: string;
  standardDefinitionRef?: string;
  uncertaintyRef?: string;
  /** 扩展不确定度;未给恒 null 不垫判定。 */
  expandedUncertainty?: number;
  /** 校准点标称值;与观测值都给才重算偏差。 */
  nominalValue?: number;
  observedValue?: number;
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  reductionRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastRecalibratedAt?: string;
}

export interface SourceCalibrationStandardInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceCalibrationStandardUnit[];
  requiredQuantities?: SourceCalibrationQuantity[];
  declaredValidTotal?: number;
  declaredQuantityTotal?: number;
  now: string;
}

export interface SourceCalibrationStandardConfig {
  recalibrationIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  /** 不确定度上限;未注入不判定。 */
  maxUncertainty?: number;
  /** 校准点偏差容差;未注入不判定。 */
  toleranceRatio?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceCalibrationStandardVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-held'
  | 'no-traceability'
  | 'invalid-standard'
  | 'uncalibrated-quantity'
  | 'uncertainty-excess'
  | 'out-of-tolerance'
  | 'suspended'
  | 'withdrawn'
  | 'quantity-gap'
  | 'scope-reduced'
  | 'recalibration-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceCalibrationStandardFinding {
  standardId: string;
  custodianId: string;
  calibratorId: string;
  claimedStatus: SourceCalibrationStandardStatus;
  countsAsValid: boolean;
  effectiveQuantities: SourceCalibrationQuantity[];
  uncalibratedQuantities: SourceCalibrationQuantity[];
  expandedUncertainty: number | null;
  /** 校准点偏差率;未给全或标称零恒 null。 */
  deviationRatio: number | null;
  issues: string[];
}

export interface SourceCalibrationStandardReport {
  sourceId: string;
  verdict: SourceCalibrationStandardVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfHeldCount: number;
  noTraceabilityCount: number;
  invalidCount: number;
  uncalibratedCount: number;
  uncertaintyExcessCount: number;
  outOfToleranceCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  scopeReducedCount: number;
  conditionalCount: number;
  recalibrationOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredQuantities: SourceCalibrationQuantity[];
  missingQuantities: SourceCalibrationQuantity[];
  findings: SourceCalibrationStandardFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredQuantityTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const QUANTITIES: SourceCalibrationQuantity[] = [
  'length',
  'mass',
  'temperature',
  'pressure',
  'voltage',
  'time',
];
const STATUSES: SourceCalibrationStandardStatus[] = [
  'active',
  'suspended',
  'withdrawn',
  'scope-reduced',
];

function checkQuantities(
  quantities: SourceCalibrationQuantity[],
  id: string,
): void {
  if (quantities.length === 0) throw new Error(`empty quantities: ${id}`);
  for (const q of quantities) {
    if (!QUANTITIES.includes(q)) throw new Error(`unknown quantity: ${id}`);
  }
  if (new Set(quantities).size !== quantities.length) {
    throw new Error(`duplicate quantity: ${id}`);
  }
}

export function assessSourceCalibrationStandard(
  input: SourceCalibrationStandardInput,
  config: SourceCalibrationStandardConfig = {},
): SourceCalibrationStandardReport {
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (config.maxUncertainty !== undefined && !(config.maxUncertainty >= 0)) {
    throw new Error('maxUncertainty must be >= 0');
  }
  if (config.toleranceRatio !== undefined && !(config.toleranceRatio >= 0)) {
    throw new Error('toleranceRatio must be >= 0');
  }
  if (input.requiredQuantities !== undefined) {
    checkQuantities(input.requiredQuantities, 'requiredQuantities');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) {
      throw new Error(`foreign source unit: ${u.standardId}`);
    }
    if (seenIds.has(u.standardId)) {
      throw new Error(`duplicate standardId: ${u.standardId}`);
    }
    seenIds.add(u.standardId);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.standardId}`);
    }
    checkQuantities(u.quantities, u.standardId);
    checkQuantities(u.calibratedQuantities, u.standardId);
    for (const q of u.calibratedQuantities) {
      if (!u.quantities.includes(q)) {
        throw new Error(
          `calibrated quantity outside claimed quantities: ${u.standardId}`,
        );
      }
    }
    if (u.reducedQuantities !== undefined) {
      checkQuantities(u.reducedQuantities, u.standardId);
      for (const q of u.reducedQuantities) {
        if (!u.quantities.includes(q)) {
          throw new Error(
            `reduced quantity outside original quantities: ${u.standardId}`,
          );
        }
      }
      if (u.reducedQuantities.length >= u.quantities.length) {
        throw new Error(
          `reduced quantities not smaller than original: ${u.standardId}`,
        );
      }
    }
    if (
      u.expandedUncertainty !== undefined &&
      !(Number.isFinite(u.expandedUncertainty) && u.expandedUncertainty >= 0)
    ) {
      throw new Error(`bad expandedUncertainty: ${u.standardId}`);
    }
    if (u.nominalValue !== undefined && !Number.isFinite(u.nominalValue)) {
      throw new Error(`bad nominalValue: ${u.standardId}`);
    }
    if (u.observedValue !== undefined && !Number.isFinite(u.observedValue)) {
      throw new Error(`bad observedValue: ${u.standardId}`);
    }
    if (!DIGEST_RE.test(u.subjectDigest)) {
      throw new Error(`bad subject digest: ${u.standardId}`);
    }
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.standardId}`);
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
      throw new Error(`bad issuedAt: ${u.standardId}`);
    }
    if (!Number.isFinite(expires)) {
      throw new Error(`bad expiresAt: ${u.standardId}`);
    }
    if (issued > nowMs) {
      throw new Error(`issuedAt in future: ${u.standardId}`);
    }
    if (expires <= issued) {
      throw new Error(`expiresAt not after issuedAt: ${u.standardId}`);
    }
    if (u.lastRecalibratedAt !== undefined) {
      const c = Date.parse(u.lastRecalibratedAt);
      if (!Number.isFinite(c)) {
        throw new Error(`bad lastRecalibratedAt: ${u.standardId}`);
      }
      if (c > nowMs) {
        throw new Error(`lastRecalibratedAt in future: ${u.standardId}`);
      }
      if (c < issued) {
        throw new Error(`lastRecalibratedAt before issuedAt: ${u.standardId}`);
      }
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfHeldCount = 0;
  let noTraceabilityCount = 0;
  let invalidCount = 0;
  let uncalibratedCount = 0;
  let uncertaintyExcessCount = 0;
  let outOfToleranceCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let scopeReducedCount = 0;
  let conditionalCount = 0;
  let recalibrationOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceCalibrationStandardFinding[] = [];
  const covered = new Set<SourceCalibrationQuantity>();

  for (const u of input.units) {
    const issues: string[] = [];
    const self =
      u.custodianId === input.sourceOwnerId ||
      u.custodianId === u.calibratorId;
    const hasTraceability =
      !!u.referenceStandardRef && !!u.traceabilityChainRef;
    const expired = Date.parse(u.expiresAt) <= nowMs;
    const effectiveQuantities =
      u.claimedStatus === 'scope-reduced' && u.reducedQuantities
        ? u.reducedQuantities
        : u.quantities;
    const uncalibratedQuantities = effectiveQuantities.filter(
      (q) => !u.calibratedQuantities.includes(q),
    );
    const deviationRatio =
      u.nominalValue !== undefined &&
      u.observedValue !== undefined &&
      u.nominalValue !== 0
        ? Math.abs(u.observedValue - u.nominalValue) /
          Math.abs(u.nominalValue)
        : null;
    const live =
      u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced';
    const uncertaintyExcess =
      live &&
      config.maxUncertainty !== undefined &&
      u.expandedUncertainty !== undefined &&
      u.expandedUncertainty > config.maxUncertainty;
    const outOfTolerance =
      live &&
      config.toleranceRatio !== undefined &&
      deviationRatio !== null &&
      deviationRatio > config.toleranceRatio;

    let invalid = false;
    if (live) {
      if (!u.standardDefinitionRef || !u.uncertaintyRef) invalid = true;
      if (
        u.claimedStatus === 'scope-reduced' &&
        (!u.reductionRef || !u.reducedQuantities)
      ) {
        invalid = true;
      }
    } else if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) invalid = true;
    } else if (!u.withdrawalRef) {
      invalid = true;
    }

    if (self) {
      issues.push('self-held');
      selfHeldCount += 1;
    }
    if (!hasTraceability) {
      issues.push('no-traceability');
      noTraceabilityCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-standard');
      invalidCount += 1;
    }
    if (live && uncalibratedQuantities.length > 0) {
      issues.push('uncalibrated-quantity');
      uncalibratedCount += 1;
    }
    if (uncertaintyExcess) {
      issues.push('uncertainty-excess');
      uncertaintyExcessCount += 1;
    }
    if (outOfTolerance) {
      issues.push('out-of-tolerance');
      outOfToleranceCount += 1;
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
      hasTraceability &&
      !expired &&
      !invalid &&
      uncalibratedQuantities.length === 0 &&
      !uncertaintyExcess &&
      !outOfTolerance &&
      live;
    if (counts) {
      validCount += 1;
      for (const q of effectiveQuantities) covered.add(q);
      if (u.conditionsRef) {
        issues.push('conditional');
        conditionalCount += 1;
      }
      if (config.recalibrationIntervalMs !== undefined) {
        const overdue =
          u.lastRecalibratedAt === undefined ||
          nowMs - Date.parse(u.lastRecalibratedAt) >
            config.recalibrationIntervalMs;
        if (overdue) {
          issues.push('recalibration-overdue');
          recalibrationOverdueCount += 1;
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
      standardId: u.standardId,
      custodianId: u.custodianId,
      calibratorId: u.calibratorId,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
      effectiveQuantities,
      uncalibratedQuantities,
      expandedUncertainty: u.expandedUncertainty ?? null,
      deviationRatio,
      issues,
    });
  }

  const unitCount = input.units.length;
  const coveredQuantities = QUANTITIES.filter((q) => covered.has(q));
  const missingQuantities = (input.requiredQuantities ?? []).filter(
    (q) => !covered.has(q),
  );
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredQuantityTotalMatches =
    input.declaredQuantityTotal === undefined
      ? null
      : input.declaredQuantityTotal === coveredQuantities.length;

  const minUnits = config.minUnits ?? 1;
  const insufficient =
    unitCount < minUnits || input.requiredQuantities === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceCalibrationStandardVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfHeldCount > 0) verdict = 'self-held';
  else if (noTraceabilityCount > 0) verdict = 'no-traceability';
  else if (invalidCount > 0) verdict = 'invalid-standard';
  else if (uncalibratedCount > 0) verdict = 'uncalibrated-quantity';
  else if (uncertaintyExcessCount > 0) verdict = 'uncertainty-excess';
  else if (outOfToleranceCount > 0) verdict = 'out-of-tolerance';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingQuantities.length > 0) verdict = 'quantity-gap';
  else if (scopeReducedCount > 0) verdict = 'scope-reduced';
  else if (recalibrationOverdueCount > 0) verdict = 'recalibration-overdue';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (conditionalCount > 0) verdict = 'conditional';
  else if (renewalDueCount > 0) verdict = 'renewal-due';
  else if (
    declaredValidTotalMatches === false ||
    declaredQuantityTotalMatches === false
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
    selfHeldCount,
    noTraceabilityCount,
    invalidCount,
    uncalibratedCount,
    uncertaintyExcessCount,
    outOfToleranceCount,
    suspendedCount,
    withdrawnCount,
    scopeReducedCount,
    conditionalCount,
    recalibrationOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredQuantities,
    missingQuantities,
    findings,
    declaredValidTotalMatches,
    declaredQuantityTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceCalibrationStandardClean(
  report: SourceCalibrationStandardReport,
): void {
  if (!report.passed) {
    throw new Error(`source calibration standard not clean: ${report.verdict}`);
  }
}
